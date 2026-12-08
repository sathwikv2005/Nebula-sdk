# Nebula

### Trust the device. Simplify access.

Nebula is an open-source, device-restricted access framework for protecting sensitive application endpoints through cryptographically verified device identities.

Think admin dashboards, employee portals, internal management tools, and other resources that shouldn't be accessible from just any device.

Instead of relying on traditional credentials, Nebula establishes trust between an application and an explicitly approved device.

**Enroll once. Authenticate automatically.**

Once a device is enrolled and approved, the client SDK automatically handles authentication, session management, and reauthentication. Users never need to manually log in to Nebula.

No additional passwords. No additional login forms. No manual session management.

---

## Why Nebula?

Traditional authentication answers one question:

_Who are you?_

But for sensitive resources, there's another important question:

_Is this an authorized device?_

A valid username and password shouldn't automatically grant an unfamiliar device access to sensitive resources.

Nebula adds a cryptographic device-level layer of access control that works alongside your existing authentication and authorization systems.

## How it works

### 1. Enroll

The user initiates a one-time enrollment from their device. The client generates a cryptographic key pair and submits an enrollment request.

### 2. Approve

An administrator reviews and approves the enrollment request, associating the device with an application.

### 3. Access

The user simply uses the application.

The Nebula client SDK automatically handles:

- Cryptographic challenge-response authentication.
- Session acquisition and caching.
- Authentication tokens for protected requests.
- Reauthentication when sessions expire.

**Enrollment is the only manual step required from the user.** Everything afterward is handled transparently by the client SDK.

### 4. Manage

Administrators can review, manage, and revoke enrolled devices at any time.

---

## Features

- **Device-bound identity** — Authenticate using asymmetric cryptography rather than reusable passwords.
- **Hardware-backed keys** — Protect private keys using native hardware security mechanisms on supported devices.
- **Invisible authentication** — Automatically authenticate devices and manage sessions without user interaction.
- **Controlled enrollment** — Only explicitly approved devices can authenticate.
- **Revocable access** — Remove device authorization without changing user credentials.
- **Application-level isolation** — Manage trusted devices within individual application contexts.
- **Selective endpoint protection** — Choose which endpoints require device authentication.
- **Administrator dashboard** — Manage applications, devices, and enrollment requests.
- **Modular architecture** — Framework-independent core with pluggable storage and client integrations.

---

## Packages

Nebula is maintained as a TypeScript-first monorepo.

| Package                                               | Description                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| [`@nebula-sdk/core`](./packages/core)                 | Core enrollment, authentication, device and session management.     |
| [`@nebula-sdk/express`](./packages/express)           | Express integration and device authentication middleware.           |
| [`@nebula-sdk/mongoose`](./packages/mongoose)         | MongoDB storage adapter.                                            |
| [`@nebula-sdk/dashboard`](./packages/dashboard)       | Web-based administrator dashboard.                                  |
| [`@nebula-sdk/react-native`](./packages/react-native) | Native device identity, cryptography, and automatic authentication. |
| [`@nebula-sdk/logger`](./packages/logger)             | Structured logging infrastructure.                                  |

Refer to each package's documentation for installation, configuration, and usage.

---

## Getting started

### Server

Install the Express integration:

```bash
npm install @nebula-sdk/express
```

Protect your endpoints using Nebula's authentication middleware:

```javascript
const nebula = new Nebula({
	uri: process.env.MONGOURI,
	secret: process.env.NEBULA_SECRET,

	admin: {
		username: process.env.NEBULA_ADMIN_USER,
		password: process.env.NEBULA_ADMIN_PASSWORD,
	},
})

// Mount Nebula's internal routes
app.use(nebula.router())

// A regular, publicly accessible endpoint
app.get('/api/public', (req, res) => {
	res.json({ message: 'Hello, world!' })
})

// A device-protected endpoint
app.get('/api/private', nebula.authDevice(), (req, res) => {
	res.json({ message: 'Access granted.' })
})
```

### Client

Install the React Native SDK:

```bash
npm install @nebula-sdk/react-native
```

```typescript
import { Nebula } from '@nebula-sdk/react-native'

const nebula = new Nebula()

// One-time device enrollment
const code = await nebula.requestEnrollment('https://example.com')

// After administrator approval, simply access protected resources
const response = await nebula.fetch('https://example.com/api/private')
```

The client automatically authenticates the device, attaches the session token, and handles reauthentication when necessary.

**No explicit login calls are required.**

---

## Security

Nebula uses asymmetric cryptography to establish device identity. Private keys remain on the client, while servers verify device identity through short-lived, single-use cryptographic challenges.

Authenticated sessions use cryptographically secure, short-lived tokens that are stored as hashes on the server.

Nebula complements existing user authentication and authorization systems. It establishes trust in a device identity, not the identity of the person operating it.

HTTPS is required for secure production deployments. Session tokens are bearer credentials and must be protected accordingly.

---

## Development

Nebula uses pnpm workspaces.

```bash
git clone https://github.com/sathwikv2005/nebula-sdk.git
cd nebula-sdk
pnpm install
```

Refer to individual package READMEs for package-specific development instructions.

## Project status

Nebula is under active development. APIs and features may evolve as the project matures.

## License

Nebula is open-source software released under the [MIT License](./LICENSE).
