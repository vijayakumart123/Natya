# Natya Billing

React Native billing client with a local Node.js, Express, and MySQL backend.

## Local setup

1. Install MySQL and make sure a local MySQL account `root` with password `root` is available. The backend creates the `natya_billing` database and tables at startup.
2. In `backend/`, run `npm install`. Copy `.env.example` to `.env`, configure Twilio Verify for login codes and WhatsApp Cloud API if sending bills/receipts, then run `npm start`.
3. The first startup creates a Super Admin account with mobile `9000000001`. Sign in by requesting an SMS code. To use a different first admin mobile, set `INITIAL_USER_MOBILE` before first startup.
4. In the project root, run `npm install`, then `npm start`; launch with `npm run android` or `npm run ios`.

The app's API address is configured centrally in `src/api.js`. Debug/testing builds (`__DEV__`) use `PREVIEW_API_URL` (or `NATYA_PREVIEW_API_URL` / `NATYA_API_URL`) when set, while release builds target Production (`https://natya-ecru.vercel.app/api`). For a local backend on an Android emulator use `http://10.0.2.2:3000/api`, or your computer's LAN IP for a physical phone on the same network.

## Login codes (Static OTP)

By default, login uses static OTP mode (`OTP_MODE=static`, `OTP_DEV_CODE=0000`) across local development, Preview, and Production without calling Twilio. Requesting a code checks that the mobile number belongs to an active, unblocked user and does not send an SMS or expose the code in API responses or logs; enter `0000` (or your configured `OTP_DEV_CODE`) to sign in.

If you want to enable SMS delivery via Twilio Verify later, set `OTP_MODE=twilio` and configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` in `backend/.env` (or your deployment environment); the app accepts 10-digit Indian mobile numbers and the server sends them as `+91` numbers. Keep provider credentials on the backend and out of the React Native app.

## WhatsApp PDF delivery

The app asks for the customer's 10-digit mobile number when the operator taps **Create Bill & Generate Receipt**. The backend generates a bill/invoice PDF with PDFKit, uploads it to Meta's WhatsApp Business Cloud API, then sends the PDF directly to the number. It does not open a share sheet. For Indian 10-digit customer numbers, the backend adds country code `91` when sending.

Set these backend `.env` values to enable sending:

- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_API_VERSION` (defaults to `v27.0`)

For a long-running backend, use a System User access token with WhatsApp messaging access; Meta's temporary API Setup token expires. The draft `backend/templates/natya_payment_receipt_pdf.json` defines a Utility template with a PDF document header and body fields for customer, document type, reference, and organization. Create it in WhatsApp Manager as a document-header template, add a sample PDF, and wait for Meta approval. Then set `WHATSAPP_TEMPLATE_NAME=natya_payment_receipt_pdf` and `WHATSAPP_TEMPLATE_LANGUAGE=en_US` in `backend/.env`. The backend sends the uploaded bill or receipt PDF in the header and fills the four body fields. Without an approved template and valid Cloud API credentials, the document is not delivered. These credentials come from a WhatsApp Business Platform account; an npm package alone cannot send through a personal WhatsApp account. The backend uses the official Cloud API over HTTPS and PDFKit for PDF creation.

## Database settings

Defaults: host `127.0.0.1`, port `3306`, MySQL user `root`, password `root`, database `natya_billing`. Override with `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`.
