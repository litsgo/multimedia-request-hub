# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## System emails (completed outputs and temporary passwords)

The `complete-request-with-output` and `set-requester-password` functions send email from the system Gmail account over SMTP (`supabase/functions/_shared/system-email.ts`), using a private Supabase Storage bucket for outputs. Create a Google App Password for `multimediabugemco@gmail.com` (2-Step Verification must be on), then set the secrets below. `SITE_URL` is the live site address used for the "Sign in now" link. Keep `ADMIN_EMAIL` aligned with `VITE_ADMIN_EMAIL` and the admin email in the storage upload policy. Apply the database migrations and deploy the functions only after confirming the Supabase CLI is linked to the intended project:

```sh
supabase secrets set SMTP_USERNAME=multimediabugemco@gmail.com SMTP_PASSWORD="your-16-letter-app-password" SITE_URL="https://your-live-site" ADMIN_EMAIL=multimediabugemco@gmail.com
supabase db push
supabase functions deploy complete-request-with-output
supabase functions deploy delete-requester-account
supabase functions deploy set-requester-password
```

## Signup confirmation email

Signup confirmation emails are sent from `Multimedia Request Hub <multimediabugemco@gmail.com>` through Gmail SMTP, using the branded template in `supabase/templates/confirmation.html`. The settings are recorded in `supabase/config.toml`; apply them to the hosted project in the Supabase Dashboard:

1. Turn on 2-Step Verification for `multimediabugemco@gmail.com`, then create a Google App Password at https://myaccount.google.com/apppasswords.
2. **Authentication → Emails → SMTP Settings**: enable custom SMTP with host `smtp.gmail.com`, port `465`, username `multimediabugemco@gmail.com`, password = the App Password, sender email `multimediabugemco@gmail.com`, sender name `Multimedia Request Hub`.
3. **Authentication → Emails → Templates → Confirm signup**: set the subject to `Confirm your Multimedia Request Hub account` and paste the contents of `supabase/templates/confirmation.html` into the message body.
4. **Authentication → Rate Limits**: raise the email limit as needed (Gmail itself allows roughly 500 emails per day).

The requester-account migration backfills existing complete account metadata and syncs `auth.users` into `public.employees` on account creation and profile updates.

The `delete-requester-account` function requires a signed-in Supabase admin account. It removes the Auth user, `public.employees` row, linked request records, and their uploaded/completion files.

The `set-requester-password` function lets an authenticated admin set a temporary password for a requester. The requester can then change it in the Requester Profile; existing passwords are never readable.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
