# Cryptid Reserve

A full-stack web application for managing a fictional creature reserve, developed as part of the Web Development course (2DV518) at Linnaeus University, Sweden.

The application combines an interactive JavaScript frontend with a Node.js and Express backend, MongoDB database and external API integrations.

## Features

- Interactive creature and habitat management
- Creature adoption, feeding, renaming and releasing
- User registration and authentication
- Cookie-based session management
- Dynamic hunger, mood, strength and age simulation
- Real-time weather integration using the SMHI API
- External hub and leaderboard integration
- REST API communication
- Reusable Web Components
- Client-side routing and error handling
- Form validation
- Responsive web design
- Automated frontend, backend and API testing

## Technologies

### Frontend

- HTML5 and CSS3
- JavaScript (ES6+)
- Web Components and Shadow DOM
- Fetch API

### Backend

- Node.js
- Express.js
- MongoDB
- REST APIs

### Development Tools

- Docker and Docker Compose
- Git and GitHub
- npm
- ESLint and Prettier

## My Contributions

### Frontend Development

- Developed interactive frontend components and views.
- Implemented API requests and client-side data handling.
- Implemented creature adoption and feeding functionality.
- Developed routing and navigation.
- Worked on responsive layouts and form validation.
- Wrote automated tests to validate application behaviour.

### Backend Development

- Implemented REST API endpoints and database operations.
- Developed user registration, authentication and session management.
- Implemented creature management and habitat validation rules.
- Developed hunger, mood, strength and age simulation logic.
- Integrated external weather data using the SMHI API.
- Implemented weather caching and error handling.
- Implemented external hub communication and leaderboard integration.
- Developed automated backend tests and validated API behaviour.

## Getting Started

### Prerequisites

- Node.js 24
- npm
- Git
- Docker with Docker Compose

### Installation

Clone the repository and install its dependencies:

```bash
git clone https://github.com/manya-mrae/cryptid-reserve.git
cd cryptid-reserve
npm ci
cp .env.example .env
```

### Start the Database

Make sure Docker is running, then execute:

```bash
npm run db
```

### Start the Backend

```bash
API_PORT=3001 npm run api
```

### Start the Frontend

In a separate terminal, execute:

```bash
CLIENT_PORT=5174 API_URL=http://127.0.0.1:3001 npm run dev
```

Open the application at http://localhost:5174.

### Demo Account

For local development with the default demo configuration:

- Username: `owner`
- Password: `owner`

Default demo credentials are intended for local development only.

## Testing and Code Quality

Run frontend tests:

```bash
npm test -w client
```

Run backend and API contract tests:

```bash
npm test -w server
```

Run ESLint and Prettier checks:

```bash
npm run check
```

The project includes automated tests for authentication, API endpoints,
creature management, business rules and external service integration.

Some tests relate to optional features and future development stages
that are not yet implemented.

## Project Status

- Phase 1 — Frontend development: Core functionality implemented
- Phase 2 — Backend development: Core functionality implemented
- Phase 3 — Further development: Planned

The frontend and backend are integrated with a MongoDB database.
Optional functionality remains under development.

## Acknowledgements

Developed by Manya Mirzaei as part of the 2DV518 Web Development course
at Linnaeus University, Sweden.

The original project structure, starter code and mock API server were
provided by the course staff. My contributions focus on implementing,
integrating and testing the frontend and backend functionality.