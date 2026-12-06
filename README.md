# BookNest — Angular Frontend

BookNest is a hotel room and booking management website developed for the **COM661 Full Stack Strategies and Development** coursework. It allows visitors to explore available rooms and gives registered customers a place to manage their bookings, reviews and account details. A separate administration area provides tools for managing hotel operations.

This repository contains the **Angular frontend**. Room information, customer accounts, bookings and reviews are handled by a separate Flask REST API backed by MongoDB.

## Technologies

- **Angular 20** — application structure, components and routing
- **TypeScript** — frontend logic and typed data models
- **HTML and CSS** — page layout, styling and responsive design
- **Angular Reactive Forms** — form input and validation
- **Angular HttpClient and RxJS** — communication with the backend
- **Angular Router** — page navigation and access control
- **Google Identity Services** — optional Google account sign-in
- **Jasmine and Karma** — Angular unit testing

## Features

### Room browsing

Visitors can view the available room categories, open a room's details and search for a suitable stay. The room search supports combinations of filters, including room type, amenities, price, number of guests and travel dates. Search results can be sorted and are displayed with pagination.

Room detail pages show descriptions, guest capacity, amenities, pricing and availability information. The room photographs are representative images for each room category.

### Customer accounts

Customers can register, sign in and access their account area. The authentication pages include password visibility controls, form validation and password recovery pages. Google sign-in is available when the application has been configured with a valid Google web client ID.

After signing in, the navigation bar displays a circular profile avatar using the first letter of the customer's email address. The account page allows customers to view and update their personal details and change their password.

### Bookings and reviews

Signed-in customers can choose dates and guest details, check availability and submit a booking. Their booking area provides access to upcoming, past and cancelled stays, including actions for changing or cancelling eligible reservations.

Customers can also view room reviews and manage reviews linked to their own stays. Review availability and permitted actions are checked by the backend.

### Administration

The administrator section is restricted to accounts with the appropriate role. It includes:

- A dashboard with booking information
- Booking management and status updates
- Room management, including availability/status controls
- Review moderation
- Analytics covering bookings, occupancy, revenue and room utilisation

### Usability

The interface is designed for desktop and smaller screens. It includes loading and error messages, form validation, confirmation dialogs, notification messages and accessible navigation features. BookNest uses a consistent navy-and-gold visual style across the public, customer and administration pages.

## Project structure

```text
BookNest_Frontend/
├── public/
│   └── images/                 # BookNest branding and room photographs
├── src/
│   ├── app/
│   │   ├── components/         # Pages and page-specific components
│   │   ├── core/               # Shared application services and HTTP handling
│   │   ├── guards/             # Authentication and administrator route guards
│   │   ├── services/           # Backend API services
│   │   ├── shared/             # Reusable controls, models, pipes and validators
│   │   ├── styles/             # Shared component styles
│   │   ├── app.config.ts       # Application providers and configuration
│   │   └── app.routes.ts       # Application routes
│   ├── environments/
│   │   └── environment.ts      # API address and Google client ID
│   ├── index.html
│   ├── main.ts
│   └── styles.css
├── angular.json
├── package.json
└── README.md
```

## Running the frontend locally

These instructions use **Windows PowerShell**. You will need Node.js and npm installed, together with the BookNest backend running locally.

**1. Open the frontend project**

```powershell
cd E:\BookNest_Frontend
```

**2. Install project dependencies**

```powershell
npm.cmd install
```

**3. Check the API configuration**

Open `src/environments/environment.ts`. The local API address is:

```typescript
apiUrl: 'http://127.0.0.1:5000/api/v1.0'
```

The Flask backend should be running at `http://127.0.0.1:5000`, with its MongoDB connection available. You can check the backend at:

`http://127.0.0.1:5000/api/v1.0/health`

**4. Start Angular**

```powershell
ng.cmd serve --port 4200
```

Open **http://localhost:4200/** in your browser. The development server reloads the application when source files change.

Run Flask and Angular in **separate terminals**. Angular displays the interface, while Flask processes API requests and communicates with MongoDB.

## Google sign-in configuration

Email and password sign-in works independently of Google sign-in. To enable the Google button:

1. Create a **Web application** OAuth client in Google Cloud.
2. Add `http://localhost:4200` to its authorised JavaScript origins.
3. Put the Google **client ID** in `googleClientId` inside `src/environments/environment.ts`.
4. Set the same client ID as `GOOGLE_CLIENT_ID` in the backend's local `.env` file.
5. Restart the frontend and backend servers after updating the configuration.

The client ID is a public application identifier. **Do not place Google client secrets, MongoDB credentials, Flask secret keys or user passwords in the frontend repository.** Google tokens are verified by the Flask backend rather than trusted by the browser alone.

If you use a different frontend address or port, its origin must also be configured correctly in Google Cloud and allowed by the Flask CORS settings.

## Main application routes

| Route | Page | Access |
|---|---|---|
| `/` | Home | Public |
| `/rooms` | Room search | Public |
| `/rooms/:id` | Room details | Public |
| `/login` | Sign in | Guest |
| `/register` | Create an account | Guest |
| `/forgot-password` | Request a password reset | Public |
| `/reset-password` | Reset password | Public |
| `/account` | My account | Signed-in user |
| `/book/:roomId` | Create a booking | Signed-in user |
| `/my-bookings` | My bookings | Signed-in user |
| `/edit-booking/:bookingId` | Edit a booking | Signed-in user |
| `/my-reviews` | My reviews | Signed-in user |
| `/admin` | Administration dashboard | Administrator |
| `/admin/bookings` | Manage bookings | Administrator |
| `/admin/rooms` | Manage rooms | Administrator |
| `/admin/reviews` | Moderate reviews | Administrator |
| `/admin/analytics` | Reports and analytics | Administrator |

Angular guards help control navigation. The Flask API also enforces authentication, ownership and role permissions for protected operations.

## Backend integration

Angular uses `HttpClient` services in `src/app/services/` to request data from the Flask API. The main API areas are:

| API area | Used for |
|---|---|
| `/rooms`, `/rooms/search`, `/room-types` | Room listings and filters |
| `/rooms/<room_id>/availability` | Checking selected stay dates |
| `/register`, `/login`, `/logout`, `/auth/google` | Customer authentication |
| `/forgot-password`, `/reset-password` | Password recovery |
| `/users/me` | Account details |
| `/bookings`, `/bookings/my` | Reservations and booking history |
| `/rooms/<room_id>/reviews`, `/user/reviews` | Room and customer reviews |
| `/admin/*`, `/bookings/statistics` | Management and reporting |

The frontend uses a session token for protected requests. Room search and other list views also use query parameters for filters, sorting and pagination.

The backend is maintained as a **separate repository** (`BookNest_Backend`). Its README explains the database structure, backend configuration and API routes in more detail.

## Building and testing

To check that the application compiles and generate a production build:

```powershell
npm.cmd run build
```

Build output is placed in the `dist/` directory.

To run the Angular unit tests:

```powershell
npm.cmd test -- --watch=false
```

The supplied test setup uses Karma and Jasmine and requires a compatible browser, normally Google Chrome. A successful build does not by itself confirm that every booking or account workflow works with the live API.

Before submitting the project, check the main customer and administrator journeys in the browser, including registration, login, room search, booking creation, booking changes, reviews and account settings. Test at both desktop and mobile widths.

## Notes for development

- Keep `node_modules/`, `dist/`, local backup folders and environment secrets out of Git.
- Use the existing Flask API and MongoDB dataset when testing; **do not reset or reseed the database** simply to run the frontend.
- Check that the backend allows requests from `http://localhost:4200` if the browser reports a CORS error.
- If port 4200 is already in use, stop the previous Angular server before starting another instance, particularly when testing Google sign-in.

## Coursework context

BookNest was built as a full-stack coursework project, with the frontend and backend maintained separately to make their responsibilities and development progress easier to follow.
