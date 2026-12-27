"""Transactional data access abstraction.

Production uses Firebase Firestore. Development/testing uses an atomic,
file-backed local store with the exact same transaction semantics so that
booking integrity can be verified without cloud credentials.
"""
from __future__ import annotations

import copy
import json
import os
import threading
from abc import ABC, abstractmethod
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, AsyncIterator, Dict, List, Optional

from app.config import Settings, firebase_credentials_dict


class Transaction(ABC):
    @abstractmethod
    def get(self, collection: str, doc_id: str) -> Optional[dict]: ...

    @abstractmethod
    def set(self, collection: str, doc_id: str, data: dict) -> None: ...

    @abstractmethod
    def delete(self, collection: str, doc_id: str) -> None: ...


class Store(ABC):
    @abstractmethod
    def get(self, collection: str, doc_id: str) -> Optional[dict]: ...

    @abstractmethod
    def all(self, collection: str) -> List[dict]: ...

    @abstractmethod
    def query(self, collection: str, **filters: Any) -> List[dict]: ...

    @abstractmethod
    def set(self, collection: str, doc_id: str, data: dict) -> None: ...

    @abstractmethod
    def delete(self, collection: str, doc_id: str) -> None: ...

    @abstractmethod
    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[Transaction]: ...


class LocalTx(Transaction):
    def __init__(self, data: Dict[str, Dict[str, dict]]):
        self._data = data

    def get(self, collection: str, doc_id: str) -> Optional[dict]:
        doc = self._data.setdefault(collection, {}).get(doc_id)
        return copy.deepcopy(doc) if doc is not None else None

    def set(self, collection: str, doc_id: str, data: dict) -> None:
        self._data.setdefault(collection, {})[doc_id] = copy.deepcopy(data)

    def delete(self, collection: str, doc_id: str) -> None:
        self._data.setdefault(collection, {}).pop(doc_id, None)


class LocalStore(Store):
    def __init__(self, path: str):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        if self.path.exists():
            with open(self.path, "r", encoding="utf-8") as fh:
                self._data = json.load(fh)
        else:
            self._data = {}
        self._persist()

    def _persist(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(self._data, fh, indent=2, default=str)
        os.replace(tmp, self.path)

    def get(self, collection: str, doc_id: str) -> Optional[dict]:
        with self._lock:
            doc = self._data.get(collection, {}).get(doc_id)
            return copy.deepcopy(doc) if doc is not None else None

    def all(self, collection: str) -> List[dict]:
        with self._lock:
            return copy.deepcopy(list(self._data.get(collection, {}).values()))

    def query(self, collection: str, **filters: Any) -> List[dict]:
        with self._lock:
            out = []
            for doc in self._data.get(collection, {}).values():
                if all(_match(doc.get(k), v) for k, v in filters.items()):
                    out.append(copy.deepcopy(doc))
            return out

    def set(self, collection: str, doc_id: str, data: dict) -> None:
        with self._lock:
            self._data.setdefault(collection, {})[doc_id] = copy.deepcopy(data)
            self._persist()

    def delete(self, collection: str, doc_id: str) -> None:
        with self._lock:
            self._data.setdefault(collection, {}).pop(doc_id, None)
            self._persist()

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[Transaction]:
        with self._lock:
            backup = copy.deepcopy(self._data)
            tx = LocalTx(self._data)
            try:
                yield tx
            except Exception:
                self._data = backup
                raise
            self._persist()


def _match(value: Any, expected: Any) -> bool:
    if isinstance(expected, (list, tuple, set)):
        return value in expected
    return value == expected


class FirestoreTx(Transaction):
    def __init__(self, transaction: Any, db: Any):
        self._tx = transaction
        self._db = db

    def get(self, collection: str, doc_id: str) -> Optional[dict]:
        snap = self._tx.get(self._db.collection(collection).document(doc_id))
        return snap.to_dict() if snap.exists else None

    def set(self, collection: str, doc_id: str, data: dict) -> None:
        self._tx.set(self._db.collection(collection).document(doc_id), data)

    def delete(self, collection: str, doc_id: str) -> None:
        self._tx.delete(self._db.collection(collection).document(doc_id))


class FirestoreStore(Store):
    def __init__(self, settings: Settings):
        import firebase_admin
        from firebase_admin import credentials, firestore

        creds_dict = firebase_credentials_dict(settings)
        if not firebase_admin._apps:
            cert = credentials.Certificate(creds_dict) if creds_dict else credentials.ApplicationDefault()
            firebase_admin.initialize_app(cert, {"projectId": settings.FIREBASE_PROJECT_ID} if settings.FIREBASE_PROJECT_ID else None)
        self._db = firestore.client(database=settings.FIRESTORE_DATABASE)

    def get(self, collection: str, doc_id: str) -> Optional[dict]:
        snap = self._db.collection(collection).document(doc_id).get()
        return snap.to_dict() if snap.exists else None

    def all(self, collection: str) -> List[dict]:
        return [s.to_dict() for s in self._db.collection(collection).stream()]

    def query(self, collection: str, **filters: Any) -> List[dict]:
        q = self._db.collection(collection)
        for key, value in filters.items():
            if isinstance(value, (list, tuple, set)):
                q = q.where(key, "in", list(value))
            elif value is not None:
                q = q.where(key, "==", value)
        return [s.to_dict() for s in q.stream()]

    def set(self, collection: str, doc_id: str, data: dict) -> None:
        self._db.collection(collection).document(doc_id).set(data)

    def delete(self, collection: str, doc_id: str) -> None:
        self._db.collection(collection).document(doc_id).delete()

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[Transaction]:
        # Firestore's Transaction context manager commits on clean exit and
        # rolls back when an exception propagates.
        with self._db.transaction() as tx:
            yield FirestoreTx(tx, self._db)


def create_store(settings: Settings) -> Store:
    if settings.using_firestore:
        return FirestoreStore(settings)
    return LocalStore(settings.LOCAL_DATA_FILE)
