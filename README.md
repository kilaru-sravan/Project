# Professional Skill Certification Tracking System

A complete student-friendly web application built with:

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js with Express
- Database: SQLite
- Security: bcrypt password hashing and JWT authentication

## 1. Project Structure

```text
project/
â”œâ”€â”€ backend/
â”‚   â”œâ”€â”€ server.js
â”‚   â”œâ”€â”€ db.js
â”‚   â”œâ”€â”€ package.json
â”‚   â”œâ”€â”€ package-lock.json
â”‚   â”œâ”€â”€ middleware/
â”‚   â”‚   â””â”€â”€ auth.js
â”‚   â””â”€â”€ routes/
â”‚       â”œâ”€â”€ admin.js
â”‚       â”œâ”€â”€ auth.js
â”‚       â””â”€â”€ certifications.js
â”œâ”€â”€ frontend/
â”‚   â”œâ”€â”€ index.html
â”‚   â”œâ”€â”€ login.html
â”‚   â”œâ”€â”€ register.html
â”‚   â”œâ”€â”€ dashboard.html
â”‚   â”œâ”€â”€ styles.css
â”‚   â””â”€â”€ script.js
â””â”€â”€ database/
    â””â”€â”€ schema.sql
â””â”€â”€ uploads/
    â””â”€â”€ uploaded certificate files
```

## 2. Backend Code

Backend files are inside the `backend/` folder.

Important files:

- `backend/server.js` starts the Express server.
- `backend/db.js` creates and connects to the SQLite database.
- `backend/routes/auth.js` contains register and login APIs.
- `backend/routes/certifications.js` contains certification CRUD APIs.
- `backend/routes/admin.js` contains admin user management APIs.
- `backend/middleware/auth.js` protects private routes using JWT.

REST APIs included:

```text
POST   /register
POST   /login
GET    /dashboard
GET    /certifications
POST   /certifications
PUT    /certifications/:id
DELETE /certifications/:id
GET    /admin/users
DELETE /admin/users/:id
```

Default admin account:

```text
Email: admin@example.com
Password: Admin@12345
```

Default user account:

```text
Email: user@example.com
Password: User@12345
```

## 3. Frontend Code

Frontend files are inside the `frontend/` folder.

Pages:

- `index.html` landing page
- `login.html` login page
- `register.html` signup page
- `dashboard.html` user/admin dashboard
- `styles.css` shared styling
- `script.js` shared browser logic

Features:

- Attractive landing page with separate Admin Login and User Login cards
- Role-aware login screen that fills demo admin/user credentials
- Signup and login
- JWT stored in browser localStorage
- Add, edit, delete certifications
- Upload PDF/image certificate files
- View stored certificate files from the dashboard
- Search and filter certifications
- Expiring soon tracking within 30 days
- Dashboard statistics
- Admin user list and user deletion
- Dark mode toggle

## 4. Database Setup

The database is SQLite.

Schema file:

```text
database/schema.sql
```

When you run the backend, the app automatically creates:

```text
database/certifications.db
```

Tables:

```text
users
certifications
```

Certificate files are stored in:

```text
uploads/
```

## 5. Step-By-Step Execution Guide

### Step 1: Install Node.js

Download and install Node.js from:

```text
https://nodejs.org
```

After installing, check it:

```powershell
node --version
npm --version
```

### Step 2: Open Project Folder

```powershell
cd "C:\Users\Makineni Navyatha\Desktop\Professional Skill Certification project"
```

### Step 3: Install Backend Dependencies

```powershell
cd backend
npm.cmd install
```

### Step 4: Start Backend

```powershell
npm.cmd start
```

You should see:

```text
Server is running at http://localhost:3000
Default admin: admin@example.com / Admin@12345
```

### Step 5: Open Frontend

Open this URL in your browser:

```text
http://localhost:3000
```

### Step 6: Test Features

1. Login as admin using `admin@example.com` and `Admin@12345`.
2. Login as user using `user@example.com` and `User@12345`, or register a new user.
3. On the User Dashboard, add certifications with issue dates, expiry dates, and certificate files.
4. Add a certification expiring within 30 days to see the renewal warning.
5. Search and filter certifications.
6. Open uploaded certificates from the dashboard.
7. Login as admin to view all users and all certifications.

## Navyatha Sample Login

The project includes a realistic sample user with uploaded certificate PDFs:

```text
Email: navya@gmail.com
Password: Navya@12345
```

Certificates added for this user:

- IBM Python for Data Science - Valid
- JavaScript Intermediate - Expiring Soon
- Node.js Intermediate - Expired
- Oracle Database Certification - Expired

The PDF files are stored in the `uploads/` folder and can be opened from the dashboard using View Certificate.
