# Overview

This is a real-time chat application built with a full-stack TypeScript architecture. The application allows users to create anonymous chat rooms via shareable links, facilitating instant communication without requiring user registration. The system supports live messaging, user presence indicators, typing notifications, peer-to-peer voice calling via WebRTC, and administrative monitoring capabilities.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **React + TypeScript**: Main frontend framework with strict TypeScript configuration
- **Vite Build System**: Fast development server and optimized production builds
- **Shadcn/ui + Radix UI**: Component library providing accessible UI primitives
- **Tailwind CSS**: Utility-first styling with custom design tokens and dark/light theme support
- **Wouter**: Lightweight client-side routing library
- **TanStack Query**: Server state management and data fetching with caching

## Backend Architecture
- **Express.js**: RESTful API server handling HTTP requests and business logic
- **WebSocket Integration**: Real-time bidirectional communication for chat functionality
- **Session Management**: User tracking and presence status using in-memory storage
- **Modular Route Structure**: Organized API endpoints with proper error handling

## Database Layer
- **In-Memory Storage**: Currently using MemoryStorage for chat rooms, messages, and sessions
- **Storage Interface**: Abstract IStorage interface allows easy switching between in-memory and database storage
- **Schema Design**: Optimized for chat rooms, messages, and user sessions with proper relationships
- **WebRTC Signaling**: Temporary peer connection data managed through WebSocket, no database storage required

## Real-time Communication
- **WebSocket Server**: Handles live chat messages, typing indicators, user presence, and WebRTC signaling
- **Connection Management**: Tracks active users per chat room with automatic cleanup
- **Message Broadcasting**: Efficient distribution of messages to connected clients
- **WebRTC Voice Calls**: Peer-to-peer voice calling with offer/answer signaling through WebSocket
- **Voice Call Features**: Mute/unmute controls, call status indicators, and incoming call notifications

## State Management Strategy
- **Client-side**: React Query for server state, React hooks for local UI state
- **Server-side**: In-memory maps for WebSocket connections, database for persistent data
- **Real-time Updates**: WebSocket events synchronized with React Query cache invalidation

## Authentication & Security
- **Anonymous Sessions**: No user registration required, temporary user IDs generated client-side
- **Room-based Access**: Users join chat rooms via unique link identifiers
- **Input Validation**: Zod schemas for API request/response validation

## Administrative Features
- **Real-time Monitoring**: Admin dashboard showing active chats, user counts, and message statistics
- **Chat Room Management**: Overview of all active chat rooms with user presence data
- **System Analytics**: Performance metrics and usage statistics

# External Dependencies

## Database & Infrastructure
- **Neon Database**: Serverless PostgreSQL hosting with connection pooling
- **WebSocket Library**: Native Node.js WebSocket implementation for real-time features

## UI & Styling Framework
- **Shadcn/ui**: Pre-built accessible React components
- **Radix UI**: Headless UI primitives for complex interactions
- **Tailwind CSS**: Utility-first CSS framework with custom design system
- **Lucide React**: Icon library for consistent iconography

## Development Tools
- **Vite**: Fast build tool with hot module replacement
- **Drizzle Kit**: Database migration and schema management
- **TypeScript**: Static type checking across the entire application
- **ESBuild**: Fast JavaScript bundler for production builds

## Client-side Libraries
- **TanStack React Query**: Data fetching and server state management
- **React Hook Form**: Form validation and submission handling
- **Date-fns**: Date manipulation and formatting utilities
- **Wouter**: Lightweight routing solution for single-page application navigation