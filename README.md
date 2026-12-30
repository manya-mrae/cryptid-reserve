
# Cryptid Reserve

An interactive web application for managing a fictional creature reserve, developed as part of the Web Development course (2DV518) at Linnaeus University, Sweden.

## Features

- Interactive creature and habitat management
- Creature adoption, feeding and movement
- Dynamic content rendering using JavaScript
- Reusable Web Components
- REST API integration using the Fetch API
- Client-side routing and error handling
- Form validation
- Responsive web design
- Automated frontend testing

## Technologies

- HTML5 and CSS3
- JavaScript (ES6+)
- Web Components and Shadow DOM
- REST APIs
- Node.js
- MongoDB
- Docker and Docker Compose
- Git
- ESLint and Prettier

## My Contributions

- Developed interactive frontend components and views.
- Implemented API requests and client-side data handling.
- Implemented creature adoption, feeding and movement functionality.
- Developed routing and navigation.
- Worked on responsive layouts and form validation.
- Wrote automated tests to validate application behaviour.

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

Start the MongoDB database:

```bash
npm run db
```

Start the mock API server:

```bash
npm run mock
```

In a separate terminal, start the frontend:

```bash
npm run dev
```

Open the application at http://localhost:5173.

### Demo Account

For local development with the mock server:

- Username: `owner`
- Password: `owner`

## Testing and Code Quality

Run frontend tests:

```bash
npm test -w client
```

Run ESLint and Prettier checks:

```bash
npm run check
```

## Project Status

- Phase 1 — Frontend development: Completed
- Phase 2 — Backend development: Pending portfolio integration

The current version uses a course-provided mock API server for local development and demonstration. The mock server is not intended for production use.

## Acknowledgements

Developed by Manya Mirzaei as part of the 2DV518 Web Development course at Linnaeus University.

The original project structure, starter code and mock API server were provided by the course staff. My contributions focus on implementing and testing the application functionality.
