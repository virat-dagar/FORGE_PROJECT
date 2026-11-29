# Architecture

## Overview

React SPA (Vercel) communicates over REST and Socket.IO with an Express API (Render), backed by MongoDB Atlas.

The frontend uses Vite, React Router, `ThemeProvider`, and `AuthProvider`. `Layout` provides the sidebar, top bar, theme switcher, notification bell, and routed content. Pages cover login, register, dashboard, projects, and a project board.

Backend requests move through routes, `requireAuth`, controllers, shared utilities, Mongoose models, and the Socket.IO layer. Controllers check access, validate, persist, broadcast, record activity, and notify recipients.

## Real time

Project viewers join `project:<id>` rooms; authenticated users also join `user:<id>` rooms. Project events include task, comment, activity, and presence updates. Notification events are sent only to the recipient user room. Presence is in memory and counts tabs per user.
