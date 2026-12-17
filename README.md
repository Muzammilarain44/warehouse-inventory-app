# Professional Warehouse Asset & Inventory Management System

A complete, fully functional full-stack web application for recording, photographing,
searching and managing warehouse assets. Built as a software engineering internship
assignment for **Zee Links Software Development Internship**.

Every screen works against a real database — there is no mock or hardcoded data.
Dashboard statistics, categories, search results and asset records all come from
SQLite through the Flask REST API.

![Dashboard](docs/screenshots/dashboard.png)

## Features

- **Dashboard** — total assets, total categories, assets added in the last 7 days,
  and the 5 latest asset records (all computed live from the database).
- **Add New Asset** — unique Asset ID, category (preset list or your own),
  photograph upload with instant preview and drag & drop. Date and timestamp are
  generated automatically on the backend.
- **All Assets** — professional table with photograph, Asset ID, category and date
  added; search by Asset ID, filter by category, sort by date or Asset ID.
- **Asset Details** — full-size photograph, Asset ID, category, date added and the
  exact timestamp.
- **Edit & Delete** — update any field or replace the photograph; delete asks for
  confirmation and also removes the image file from the server.
- **Categories page** — every category with its live asset count; click one to see
  its assets.
- **Search Assets** — dedicated search that returns real database records.
- **Validation & safety** — required-field validation, duplicate Asset ID protection
  (HTTP 409, case-insensitive), image type + file-signature checks
  (JPG / JPEG / PNG / WEBP, max 8 MB), proper HTTP status codes and friendly
  success/error messages.
- **Responsive design** — blue/white/light-gray enterprise theme with sidebar
  navigation; works on desktop, tablet and mobile (collapsible sidebar).

## Technologies Used

| Layer    | Technology                                             |
|----------|--------------------------------------------------------|
| Frontend | React.js (Vite), JavaScript, HTML5, CSS3               |
| Backend  | Python, Flask, Flask-CORS, REST API                    |
| Database | SQLite (auto-created on first run)                     |
| Images   | Server-side uploads folder, paths stored in SQLite     |

## Project Structure

```
warehouse-inventory-app/
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx        # React entry point
│       ├── App.jsx         # Dashboard, pages, forms, table, detail view
│       ├── api.js          # Central API client (all backend calls)
│       └── styles.css      # Enterprise blue/white responsive theme
├── backend/
│   ├── app.py              # Flask REST API (all endpoints)
│   ├── database.py         # SQLite connection + schema creation
│   ├── requirements.txt
│   ├── uploads/            # Uploaded asset photographs (runtime)
│   └── tests/
│       └── test_api.py     # Automated API tests (pytest)
├── docs/screenshots/       # Dashboard + mobile screenshots
├── README.md
└── .gitignore
```

### Database schema (`assets` table)

| Column       | Type    | Notes                                  |
|--------------|---------|----------------------------------------|
| `id`         | INTEGER | Primary key, auto-increment            |
| `asset_id`   | TEXT    | Unique (case-insensitive), required    |
| `category`   | TEXT    | Required                               |
| `image_path` | TEXT    | Uploaded file name, nullable           |
| `created_at` | TEXT    | Backend-generated UTC timestamp (ISO)  |
| `updated_at` | TEXT    | Backend-generated UTC timestamp (ISO)  |

## Installation

**Prerequisites:** Python 3.10+ and Node.js 18+.

### 1. Backend (Flask + SQLite)

```bash
cd backend
python -m venv .venv
# Windows:  .venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

The API starts at **http://127.0.0.1:5000**. The SQLite database
(`backend/warehouse.db`) and the `uploads/` folder are created automatically —
no manual setup needed.

### 2. Frontend (React)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://127.0.0.1:5173** in your browser. The frontend talks to the Flask
API at `http://127.0.0.1:5000` by default (override with `VITE_API_URL` in
`frontend/.env`, see `frontend/.env.example`).

> Both servers must be running at the same time: backend on port 5000,
> frontend on port 5173.

## API Documentation

Base URL: `http://127.0.0.1:5000`. Create/update use `multipart/form-data`
(fields: `asset_id`, `category`, optional `image` file). All responses are JSON
with a `success` flag; errors return `{ "success": false, "error": "…" }`.

| Method | Endpoint                              | Description                                   |
|--------|---------------------------------------|-----------------------------------------------|
| GET    | `/api/assets`                         | All assets. Optional `?category=`, `?q=`, `?sort=newest\|oldest\|asset_id` |
| POST   | `/api/assets`                         | Add a new asset (201; 409 on duplicate ID)    |
| GET    | `/api/assets/<id>`                    | Get one asset by database id                  |
| PUT    | `/api/assets/<id>`                    | Update an asset (image optional)              |
| DELETE | `/api/assets/<id>`                    | Delete an asset and its photograph            |
| GET    | `/api/assets/search?q=WH-001`         | Search by Asset ID or category                |
| GET    | `/api/categories`                     | Categories with live asset counts             |
| GET    | `/api/dashboard/stats`                | Totals, recently added (7 days), latest 5     |
| GET    | `/uploads/<filename>`                 | Serve an uploaded photograph                  |
| GET    | `/api/health`                         | Health check                                  |

Example:

```bash
curl -F asset_id=WH-2026-001 -F category=Electronics \
     -F image=@photo.jpg http://127.0.0.1:5000/api/assets
```

## How to Test Every Feature

1. Start the backend and frontend (above) and open http://127.0.0.1:5173 —
   the dashboard starts at zero with a friendly empty state.
2. **Add** — *Add New Asset*: enter an Asset ID (e.g. `WH-2026-001`), pick a
   category, upload a JPG/PNG/WEBP photo (preview appears), submit. You land on
   the details page with the automatic date and exact timestamp.
3. **Duplicate protection** — add the same Asset ID again: the server rejects it
   with a clear error message.
4. **Dashboard** — totals and latest records update from the database.
5. **All Assets** — try the search box, the category filter and the sort menu.
6. **View / Edit / Delete** — use the row action icons; delete asks for
   confirmation first.
7. **Categories** — counts match the records; clicking a category filters the list.
8. **Search Assets** — search part of an Asset ID; results come from SQLite.
9. **Mobile** — shrink the browser window (or open on a phone on the same
   network): the sidebar collapses behind the menu button.
10. **Automated tests** — `cd backend && pip install pytest && python -m pytest tests/ -q`
    covers create, duplicate rejection, invalid image, search, categories, stats,
    update, delete and image serving against a throwaway database.

## Screenshots

| Dashboard (desktop) | Mobile |
|---------------------|--------|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Mobile](docs/screenshots/mobile.png) |

## Publishing to GitHub

```bash
cd warehouse-inventory-app
git init
git add .
git commit -m "Warehouse Asset & Inventory Management System (React + Flask + SQLite)"
git branch -M main
git remote add origin https://github.com/<your-username>/warehouse-inventory-app.git
git push -u origin main
```

Create the empty public repository on GitHub first (no README/.gitignore, to
avoid conflicts), then run the commands above. The included `.gitignore` keeps
`node_modules`, the virtual environment, the SQLite database and uploaded
photographs out of the repository.
