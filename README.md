# HireSense AI

An AI-powered resume screening and hiring assistant that helps recruiters analyze candidate resumes, match skills against job descriptions, and manage shortlists efficiently.

---

## Features

- **AI Resume Analysis**: Uses the Google Gemini API to evaluate resumes against job requirements.
- **Secure Authentication**: JWT-based login, registration, forgot password, reset password, and change password flows.
- **Email Notifications**: Integrated Gmail SMTP support for password resets and candidate communication.
- **Interactive Dashboard**: Clean React dashboard to review candidates, track shortlists, and manage hiring workflows.
- **Full-Stack Architecture**: Decoupled React (Vite) frontend and Spring Boot REST API backend.

---

## Tech Stack

- **Frontend**: React, Vite, Axios, CSS
- **Backend**: Java, Spring Boot, Spring Security (JWT), Spring Data JPA
- **Database**: MySQL
- **AI Integration**: Google Gemini API
- **Email Service**: Gmail SMTP

---

## Project Structure

```text
hiresense-ai/
├── hiresense-backend/    # Spring Boot REST API
└── hiresense-frontend/   # React + Vite web app
