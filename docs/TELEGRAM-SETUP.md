# Connect the Management Form to Your Telegram

The single-page management form at **`/intake`** sends every answer and all attached photos to your Telegram automatically when submitted. You only need two values from Telegram.

## Step 1 — Create a Telegram bot (1 minute)
1. Open Telegram and search for **@BotFather**.
2. Send `/newbot`.
3. Choose a name (e.g. `Topayinks Management`) and a username ending in `bot` (e.g. `topayinks_management_bot`).
4. Copy the **HTTP API token** BotFather gives you — this is `TELEGRAM_BOT_TOKEN`.
   Keep it secret; anyone with this token can send messages as your bot.

## Step 2 — Get your chat ID
1. Open a chat with your new bot (search its username) and send `/start`.
2. Now get your chat ID — choose either method:
   - **Easiest:** Open `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates` in your browser. Look for `"chat":{"id":123456789,...}` — that number is `TELEGRAM_CHAT_ID`.
   - Or add **@userinfobot** on Telegram, send `/start`, and copy your `Id`.
3. If you want messages in a **group** instead of your private chat: add the bot to the group, send a message in the group, then open `getUpdates` and copy the group's `chat.id` (it starts with a minus sign, e.g. `-1001234567890`).

## Step 3 — Add the credentials to the backend
Create or edit `backend/.env` (never commit this file) and add:
```env
TELEGRAM_BOT_TOKEN=1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TELEGRAM_CHAT_ID=1234567890
```
Then **restart the backend** (`uvicorn`). On Render, add the same two environment variables in the service settings and redeploy.

## Test it
1. Open `/intake` on your website.
2. Type anything in "Exact official business name…", attach one photo, and click **Submit to Telegram**.
3. You should receive a formatted message with all answers and the photo in your Telegram chat.
4. Long submissions are split into several messages (Parts 1/N) so nothing is truncated; photos are sent right after the text.

## If Telegram is not configured yet
Submissions are **never lost**: they are saved in **Admin → Intake Responses**, and the form shows a clear notice plus a **Download Answers Copy** button. As soon as the two credentials are added and the backend restarted, every future submission will go to Telegram automatically.

## Security notes
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` stay **only in the backend environment** — never in frontend code or the form page.
- Form submissions are capped at 40 attachments / 25 MB total / 9 MB per file, image-validated, and rate-limited.
- Telegram API errors are logged safely with the bot token redacted.
