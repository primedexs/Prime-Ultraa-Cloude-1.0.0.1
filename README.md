# Prime Ultraa Cloud - Frontend Demo

A multi-file dashboard UI prototype for Prime Ultraa Cloud.

## Run locally
1. Extract the ZIP archive.
2. Open `index.html` in a modern browser.
3. For the best local development experience, serve the folder with a static server such as VS Code Live Server.

## Project structure
```text
prime-ultraa-cloud/
├── index.html
├── README.md
└── assets/
    ├── css/
    │   └── styles.css
    └── js/
        ├── app.js
        └── icons.js
```

## Included
- Professional light SaaS dashboard with blue accents.
- Responsive sidebar navigation and top-right profile menu.
- Dedicated pages for overview, WhatsApp bot, endpoints, plugins, subscriptions, transactions, API keys, logs, and settings.
- SVG icon registry instead of emoji.
- Premium pricing cards and endpoint directory.
- QR and pairing-code UI simulation.
- Center-screen text-only notifications without a colored toast background.
- Basic interactions: page navigation, tabs, endpoint search, copy actions, plugin switches, and demo actions.

## Important demo limitations
This is a frontend prototype only. QR/pairing, WhatsApp sessions, API calls, payments, authentication, API keys, and persistence are not connected to a real backend. Demo actions are labeled or behave as simulations. Do not use the displayed demo account details or UI as a production security implementation.

## Next implementation phase
Connect a real backend with per-user authorization, isolated WhatsApp sessions, subscription/quota enforcement, secure API-key storage, payment webhook verification, and audit logs. Never expose secret credentials in frontend code.
