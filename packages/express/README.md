# @nebula-sdk/express

Express integration for [Nebula](../../README.md) — a device-restricted access framework for protecting sensitive application endpoints.

Protect your Express routes with cryptographically verified device identities without implementing your own enrollment workflows, authentication protocols, or session management infrastructure.

**Enroll once. Authenticate automatically.**

## Features

- Device authentication middleware.
- Selective and global endpoint protection.
- Cryptographic challenge-response authentication.
- Automatic session validation.
- Administrator-controlled device enrollment.
- Built-in administrator authentication.
- Support for custom administrator authentication.
- Integrated web-based management dashboard.
- Configurable logging.
- Custom error handling.

---

## Installation

```bash
npm install @nebula-sdk/express
```

## Quick start

```typescript
import express from 'express'
import { Nebula } from '@nebula-sdk/express'

const app = express()

const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	admin: {
		username: process.env.NEBULA_ADMIN_USER!,
		password: process.env.NEBULA_ADMIN_PASSWORD!,
	},
})

app.use(nebula.router())

// Public endpoint
app.get('/api/public', (req, res) => {
	res.json({ message: 'Hello, world!' })
})

// Device-protected endpoint
app.get('/api/private', nebula.authDevice(), (req, res) => {
	res.json({
		message: 'Access granted.',
		device: req.nebula.device,
	})
})

app.listen(3000)
```

The public endpoint remains accessible to everyone, while the protected endpoint requires a valid Nebula device session.

The Nebula client SDK automatically handles device authentication, token management, and reauthentication. Users only need to enroll their devices once and receive administrator approval.

---

## Configuration

### Core options

| Option                 | Description                                                          | Default               |
| ---------------------- | -------------------------------------------------------------------- | --------------------- |
| `secret`               | Secret used for hashing and verifying sensitive authentication data. | Required              |
| `enrollmentCodeLength` | Number of characters in generated enrollment codes.                  | `6`                   |
| `enrollmentCodeTtlMs`  | Enrollment code validity in milliseconds.                            | `300000` (5 minutes)  |
| `challengeTtlMs`       | Authentication challenge validity in milliseconds.                   | `60000` (1 minute)    |
| `sessionTtlMs`         | Device session validity in milliseconds.                             | `900000` (15 minutes) |
| `logger`               | Constructor for the logger implementation.                           | Optional              |
| `loggerOptions`        | Options passed to the logger constructor.                            | Optional              |

### Database options

| Option            | Description                                                   |
| ----------------- | ------------------------------------------------------------- |
| `uri`             | MongoDB connection URI.                                       |
| `connection`      | Existing Mongoose connection.                                 |
| `mongooseOptions` | Additional options passed to Mongoose's `createConnection()`. |

Provide either `uri` or `connection`. These options are mutually exclusive.

`mongooseOptions` can only be provided when using `uri`.

### Express options

| Option                        | Description                                                     | Default  |
| ----------------------------- | --------------------------------------------------------------- | -------- |
| `admin`                       | Credentials for built-in administrator authentication.          | —        |
| `adminAuth`                   | Custom Express administrator authentication middleware.         | —        |
| `loginPath`                   | Login page path when using custom administrator authentication. | —        |
| `enableDeviceAuthOnAllRoutes` | Enables device authentication on all Nebula routes.             | `false`  |
| `errorHandler`                | Custom Express error-handling middleware.                       | Optional |
| `dashboard`                   | Configuration for the administrator dashboard.                  | Optional |

Provide either `admin` credentials or both `adminAuth` and `loginPath`.

### Dashboard options

| Option              | Description                   |
| ------------------- | ----------------------------- |
| `dashboard.title`   | Custom dashboard page title.  |
| `dashboard.favicon` | Custom dashboard favicon URL. |

Store credentials and secrets in environment variables rather than hardcoding them into your application. Use a sufficiently strong random value for `secret`.

All TTL configuration values are specified in milliseconds.

---

## Database connection

Nebula supports both creating its own Mongoose connection and reusing an existing connection managed by your application.

### Using a connection URI

Provide a MongoDB connection URI to let Nebula create and manage its own connection.

```typescript
const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	mongooseOptions: {
		maxPoolSize: 10,
		serverSelectionTimeoutMS: 5000,
	},

	admin: {
		username: process.env.NEBULA_ADMIN_USER!,
		password: process.env.NEBULA_ADMIN_PASSWORD!,
	},
})
```

`mongooseOptions` is optional and is passed directly to Mongoose's `createConnection()`.

### Using an existing connection

If your application already manages a Mongoose connection, you can reuse it instead of creating a separate connection.

```typescript
import mongoose from 'mongoose'

await mongoose.connect(process.env.MONGOURI!)

const nebula = new Nebula({
	connection: mongoose.connection,
	secret: process.env.NEBULA_SECRET!,

	admin: {
		username: process.env.NEBULA_ADMIN_USER!,
		password: process.env.NEBULA_ADMIN_PASSWORD!,
	},
})
```

When providing an existing connection, `uri` and `mongooseOptions` must not be provided.

---

## Protecting endpoints

### Individual routes

Use `nebula.authDevice()` to protect specific endpoints.

```typescript
app.get('/api/admin', nebula.authDevice(), (req, res) => {
	res.json({ message: 'Authorized device.' })
})
```

Requests without a valid device session are rejected before reaching the route handler.

### Express routers

Protect an entire group of endpoints by applying the middleware to an Express router.

```typescript
const router = express.Router()

router.use(nebula.authDevice())

router.get('/users', getUsers)
router.get('/reports', getReports)

app.use('/api/admin', router)
```

### Global protection

Enable global device authentication on Nebula routes through `enableDeviceAuthOnAllRoutes`.

```typescript
const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	admin: {
		username: process.env.NEBULA_ADMIN_USER!,
		password: process.env.NEBULA_ADMIN_PASSWORD!,
	},

	enableDeviceAuthOnAllRoutes: true,
})
```

By default, global device authentication is disabled, allowing you to apply device authentication selectively.

To protect your application's Express routes globally, register the device authentication middleware before those routes:

```typescript
app.use(nebula.router())

app.use(nebula.authDevice())

// Routes registered below require device authentication.
app.get('/api/private', (req, res) => {
	res.json({ message: 'Access granted.' })
})
```

### Combining with existing authentication

Nebula can be used alongside your existing authentication and authorization middleware.

```typescript
app.get('/api/admin', nebula.authDevice(), authenticateUser, authorizeAdmin, (req, res) => {
	res.json({ message: 'Access granted.' })
})
```

Nebula verifies the device, while your application remains responsible for verifying the user and their permissions.

---

## Authentication context

After successful device authentication, Nebula attaches authentication information to the Express request through `req.nebula`.

```typescript
app.get('/api/device', nebula.authDevice(), (req, res) => {
	const { device, session } = req.nebula

	res.json({
		deviceId: device.id,
	})
})
```

This allows your application to access the authenticated device and its session when processing protected requests.

---

## Administrator dashboard

Nebula includes a built-in web-based administrator dashboard.

By default, the dashboard is accessible at:

```text
http://localhost:<port>/_nebula/dashboard
```

The dashboard allows administrators to:

- Create and manage applications.
- Enable and disable device enrollment.
- Review and approve enrollment requests.
- Inspect enrolled devices.
- Revoke device access.

### Built-in administrator authentication

Nebula provides a built-in administrator authentication system for applications that do not have an existing administrative login.

```typescript
const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	admin: {
		username: process.env.NEBULA_ADMIN_USER!,
		password: process.env.NEBULA_ADMIN_PASSWORD!,
	},
})
```

### Custom administrator authentication

If your application already has an authentication system, you can provide your own Express middleware.

```typescript
const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	adminAuth: authenticateAdmin,
	loginPath: '/login',
})
```

`adminAuth` must be an Express-compatible middleware that authenticates and authorizes administrator requests.

`loginPath` specifies where unauthenticated dashboard users should be redirected. It must be an absolute application path beginning with `/`.

When using custom administrator authentication:

- `loginPath` is required.
- Your application is responsible for implementing the login page.
- Your middleware must authenticate and authorize dashboard requests.
- You cannot configure both `admin` and `adminAuth`.

### Dashboard customization

Customize the dashboard's page title and favicon through the `dashboard` configuration.

```typescript
const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	adminAuth: authenticateAdmin,
	loginPath: '/login',

	dashboard: {
		title: 'My Application | Nebula Dashboard',
		favicon: '/icon.jpeg',
	},
})
```

Both options are optional. The favicon must be accessible to the browser.

---

## Logging

Nebula supports configurable logging through the `logger` and `loggerOptions` configuration options.

The official [`@nebula-sdk/logger`](../logger) package provides structured logging for Nebula services.

### Installation

```bash
npm install @nebula-sdk/logger
```

### Configuration

```typescript
import { Nebula } from '@nebula-sdk/express'
import { Logger } from '@nebula-sdk/logger'

const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	adminAuth: authenticateAdmin,
	loginPath: '/login',

	dashboard: {
		title: 'My Application | Nebula Dashboard',
		favicon: '/icon.jpeg',
	},

	logger: Logger,
	loggerOptions: {
		dir: 'logs/',
	},
})
```

The `logger` option accepts a logger constructor rather than an initialized logger instance. Nebula initializes the logger internally using the provided `loggerOptions`.

### Custom logger

You can also provide your own logger implementation, provided its constructor and implementation conform to Nebula's logging contracts.

```typescript
const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	adminAuth: authenticateAdmin,
	loginPath: '/login',

	logger: CustomLogger,
	loggerOptions: {
		dir: 'logs/',
	},
})
```

Logging is optional and is not required for device authentication.

See [`@nebula-sdk/logger`](../logger) for more information about the official logger implementation and its configuration options.

---

## Custom error handling

Nebula supports custom Express error-handling middleware through the `errorHandler` option.

This allows you to integrate Nebula's route errors with your application's existing error-handling infrastructure.

```typescript
import type { ErrorRequestHandler } from 'express'

const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
	if (res.headersSent) {
		return next(err)
	}

	console.error(err)

	res.status(500).json({
		message: 'An unexpected error occurred.',
	})
}

const nebula = new Nebula({
	uri: process.env.MONGOURI!,
	secret: process.env.NEBULA_SECRET!,

	adminAuth: authenticateAdmin,
	loginPath: '/login',

	errorHandler,
})
```

The `errorHandler` must conform to Express's `ErrorRequestHandler` interface and accept all four middleware arguments: `err`, `req`, `res`, and `next`.

When implementing a custom error handler, ensure that appropriate HTTP status codes are preserved and sensitive internal error details are not exposed to clients.

---

## Client integration

Nebula's Express integration handles server-side device authentication. Client SDKs handle device identity generation, enrollment, challenge signing, and session management.

For React Native applications, install:

```bash
npm install @nebula-sdk/react-native
```

```typescript
import { Nebula } from '@nebula-sdk/react-native'

const nebula = new Nebula()

// One-time device enrollment
const code = await nebula.requestEnrollment('https://example.com')

// After administrator approval
const response = await nebula.fetch('https://example.com/api/private')
```

The client SDK automatically authenticates the device, caches the session, attaches authentication tokens, and reauthenticates when necessary.

Authentication tokens are transmitted through the `X-Nebula-Token` request header.

**No explicit login calls are required when using the authenticated fetch helper.**

See [`@nebula-sdk/react-native`](../react-native) for client-specific documentation.

---

## Security

Nebula establishes device trust using asymmetric cryptography and short-lived, single-use authentication challenges.

Private keys remain on the client. The server stores public keys and verifies cryptographic signatures before issuing authentication sessions.

- Use HTTPS in production.
- Keep server secrets and administrator credentials confidential.
- Protect session tokens from disclosure.
- Revoke devices that are lost, compromised, or no longer authorized.
- Use application-level authentication and authorization where appropriate.
- Ensure sensitive authentication data is not exposed through logs or error responses.

Nebula establishes trust in cryptographic device identities, not the identity of the person operating the device. Session tokens are bearer credentials and must be protected accordingly.

---

## License

[MIT](../../LICENSE)

---
