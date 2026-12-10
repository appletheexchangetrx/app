# TRX App

React + Vite + TypeScript foundation for the TRX App single-store ecommerce experience.

## Requirements

- Node.js 22.12 or newer
- npm 10 or newer

## Commands

```bash
npm install
npm run dev
npm run verify
npm run preview
```

## Backend boundary

The browser client uses the Supabase project URL and publishable key configured in `src/lib/supabase.ts`. The publishable key is public by design. Never add a service-role key, secret API key, or server-side credential to frontend source.

Customer authentication remains custom-session based and is not implemented through Supabase Auth. Feature integration is introduced in later supervised modules.

## Implementation status

This branch contains Module 1 — Project Foundation only. Feature screens are route placeholders until their respective module checkpoints are approved.
