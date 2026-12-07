# Expense Tracker

A modern expense tracking application built with **React + Vite**, featuring user authentication, group management, expense splitting, and insights.

## Overview

Expense Tracker helps users manage their finances by tracking expenses, simplifying debts between groups, and providing insights into spending patterns. The application features a clean dark-themed interface with a background image, intuitive navigation, and real-time data updates.

## Features

### Authentication
- **Login/Logout** system with Supabase authentication
- Session persistence and auth state changes
- Protected routes (authenticated users only)

### Core Functionality
- **Expense Management**: Add, track, and view expenses
- **Group Management**: Create and manage groups for shared expenses
- **Debt Simplification**: Simplify debts between group members with the Simplify Debts modal
- **Settlement Tracking**: Track who owes whom with the Settle Up modal
- **Contact Management**: Import and manage contacts

### Navigation
- **Home** - Dashboard overview
- **Activity** - Recent transactions and activity
- **Balances** - View current balances
- **Insights** - Spending insights and analytics
- **People Groups** - Manage people and groups
- **Group Details** - View and manage specific groups (route: `/groups/:id`)
- **Login** - Authentication gateway

### UI/UX
- Dark theme with custom background image
- Toast notifications for user feedback
- Error Boundary for robust error handling
- Smooth page transitions with scroll restoration
- Responsive design

### Technical
- **React Query** for data fetching, caching, and state management
- **React Router** for navigation
- **Supabase** for backend (auth, database, storage)
- Vite for fast development and building
- ESLint for code quality

## Project Structure

```
src/
├── assets/              # Static assets (images, SVGs)
├── components/          # Reusable React components
│   ├── common/          # ErrorBoundary, shared UI
│   ├── contacts/        # Contact-related modals
│   ├── expenses/        # Expense details modal
│   ├── groups/          # Group-related modals
│   └── splits/          # Split selector
├── pages/               # Page components (route views)
│   ├── Activity.jsx
│   ├── Balances.jsx
│   ├── Contacts.jsx
│   ├── GroupDetails.jsx
│   ├── Home.jsx
│   ├── Insights.jsx
│   ├── Monthly.jsx
│   ├── PeopleGroups.jsx
│   └── Settlements.jsx
├── services/            # API services (Supabase clients)
│   ├── calculationEngine.js
│   ├── contactService.js
│   ├── expenseService.js
│   ├── groupService.js
│   └── settlementService.js
├── App.jsx              # Main application component
├── main.jsx             # Entry point
├── Nav.jsx              # Navigation component
├── index.css            # Global styles
└── supabaseClient.js    # Supabase client configuration
```

## Getting Started

### Prerequisites

- Node.js (v18 or higher recommended)
- npm, yarn, or pnpm

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Expense-Tracker
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up environment variables**
   Create a `.env` file in the root directory:
   ```env
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

   The app will be available at `http://localhost:5173` (or the port indicated in the terminal).

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with Vite |
| `npm run build` | Build for production |
| `npm run lint` | Run ESLint |

## Technology Stack

- **React** 18+ - UI library
- **Vite** - Build tool and dev server
- **React Router DOM** - Client-side routing
- **@tanstack/react-query** - Data fetching and state management
- **@supabase/supabase-js** - Supabase client for auth and backend
- **react-hot-toast** - Toast notifications
- **ESLint** - Code linting

## Key Components

### App.jsx
The root application component managing:
- Authentication state via Supabase
- Global query client
- Page routing with React Router
- Scroll restoration on navigation
- Protected route logic

### Nav.jsx
Navigation bar showing user info and logout functionality, only visible to authenticated users.

### Key Pages
- **Home.jsx** - Main dashboard/overview
- **Activity.jsx** - Recent activity feed
- **Balances.jsx** - Current balance tracking
- **Insights.jsx** - Spending analytics
- **PeopleGroups.jsx** - People and group management
- **GroupDetails.jsx** - Detailed group view
- **Settlements.jsx** - Settlement tracking

### Modals and Forms
- **AddExpenseForm.jsx** - Add new expenses
- **LoginForm.jsx** - Authentication form
- **SimplifyDebtsModal.jsx** - Simplify group debts
- **SettleUpModal.jsx** - Settle up with group members
- **ContactModals** - Contact import and management

## Design Notes

- **Background**: The app features a background image (`src/assets/backgroung_image.jpg`) with fixed positioning and cover styling
- **Theme**: Dark color scheme with slate and green accent colors
- **Toast notifications**: Custom-styled with green border (`#365B3D` background, white text)
- **Error Boundary**: Global error handling component

## Learn More

- [Vite Documentation](https://vitejs.dev/)
- [React Documentation](https://react.dev/)
- [React Router Documentation](https://reactrouter.com/)
- [TanStack Query Documentation](https://tanstack.com/query/v5)
- [Supabase Documentation](https://supabase.com/docs)