# DWI Admin — Dream Woods Interiors tracker

Static web app (no build step) served at https://dwi-admin.vercel.app

- `index.html` – layout and styles
- `app.js` – all logic (projects, money, vendors, files, dashboard)
- Data: Supabase project `dream-woods` (tables `dw_docs`, `dw_admins`, private bucket `dw-files`), locked to admins by row-level security
- Deploy: Vercel project `dwi-admin`, root directory `dwi-admin`, no framework, no build command
