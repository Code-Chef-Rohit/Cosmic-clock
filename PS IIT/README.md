# Cosmic Watch

Cosmic Watch is a lightweight static web application for monitoring Near-Earth Objects (NEOs).
It displays live asteroid data from NASA in a simple and user-friendly interface, helping users
understand close-approach risks and manage basic alerts.

This project contains the frontend application, which integrates with Supabase for user
authentication and data storage, and uses NASA APIs for asteroid information.

---

## Features

- Live Near-Earth Object (NEO) data from NASA
- Space-themed responsive UI
- User authentication using Supabase
- Create and manage asteroid proximity alerts
- Risk indicators based on miss distance and hazardous status
- Containerized deployment using Docker

---

## Tech Stack

- HTML  
- CSS  
- JavaScript  
- Supabase  
- NASA NeoWs API  
- Docker & Docker Compose  
- Nginx  

---

## Project Structure

├── index.html 
├── style.css 
├── script.js 
├── Dockerfile 
├── docker-compose.yml 
├── .env.example 
├── README.md 
├── AI-LOG.md 
└── postman_collection.json

---

        ## Quick Start (Docker)

        ### Prerequisites
        - Docker
        - Docker Compose

        ### Steps

        1. Copy the environment file:
        ```powershell
        copy .env.example .env

        2. Build and run the application:
            docker compose up --build

        3. Open the application in your browser:
            http://localhost:8080


        Local Development:

            This is a static website. You may open index.html directly for UI testing. For Supabase authentication to work correctly, the application must be served over HTTP using Docker or a local static server.


        Environment & Security:
            Do not commit Supabase service_role or secret keys.
            Use only the Supabase ANON/public key in the frontend.
            Rotate keys immediately if a secret key is accidentally exposed.



        Alerts Behavior:
            Alerts can be created from asteroid cards.
            Users can specify a target miss distance in kilometers.
            Alerts trigger when the asteroid miss distance is less than or equal to the user-defined threshold.
            Alerts can be managed from the Alerts page.


        Backend & API Testing:
            This project does not include a custom backend service. Supabase is used as a hosted backend for authentication and data storage.
            A placeholder postman_collection.json file is included to indicate that there are no local backend endpoints.


        Docker Deployment:
            The application is served using Nginx inside a Docker container.
            Docker Compose enables one-command startup for evaluation.
            Ensures a consistent and reproducible environment.


        AI Usage:
            AI assistance used during development is documented in the AI-LOG.md file in accordance with hackathon rules.


        License:
            This project was developed for hackathon and educational purposes only.



---

✅ **This is final and submission-safe**  
Just paste it into `README.md` and commit.

If you want, I can now:
- Review your repo as a judge
- Help you prepare a **30-second explanation** of this README
- Check Docker + Supabase setup for common mistakes