# @nebula-sdk/react-native

React Native client SDK for [Nebula](../../README.md) — a device-restricted access framework for protecting sensitive application endpoints.

Nebula establishes a cryptographic identity for your device and automatically manages authentication when accessing protected resources.

**Enroll once. Authenticate automatically.**

Users only need to enroll their devices and receive administrator approval. Authentication, session management, and reauthentication are handled automatically by the SDK.

## Features

- Native cryptographic operations.
- Hardware-backed device identity keys.
- Automatic authentication and session management.
- Authenticated fetch API.
- Multiple device identities and custom identities.
- TypeScript support.

---

## Installation

```bash
npm install @nebula-sdk/react-native
```

For iOS, run CocoaPods to link Nebula's native module:

```bash
cd ios && pod install
```

Rebuild your application after installation.

Nebula uses native modules and requires a native application build. Expo Go is not supported; Expo applications require a custom development build.

---

## Quick start

```typescript
import { Nebula } from '@nebula-sdk/react-native'

const nebula = new Nebula()
```

### 1. Enroll the device

```typescript
const code = await nebula.requestEnrollment('https://example.com')

console.log('Enrollment code:', code)
```

The SDK generates a cryptographic device identity and submits an enrollment request to the server.

Display the enrollment code to the user so that an administrator can identify and approve the request.

Enrollment must be enabled on the server before requesting enrollment.

### 2. Administrator approval

An administrator reviews and approves the enrollment request through the Nebula administrator dashboard.

### 3. Access protected endpoints

```typescript
const response = await nebula.fetch('https://example.com/api/private')

const data = await response.json()
```

The SDK automatically authenticates the device, obtains and caches a session token, attaches it to the request, and reauthenticates when necessary.

**No explicit login calls are required. Enrollment is the only manual authentication step for the user.**

---

## Configuration

```typescript
const nebula = new Nebula({
	requireHardwareBackedKeys: true,
	basePath: '/_nebula',
	enrollmentCodeLength: 6,
})
```

| Option                      | Description                                         | Default    |
| --------------------------- | --------------------------------------------------- | ---------- |
| `requireHardwareBackedKeys` | Require hardware-backed device identity keys.       | `true`     |
| `basePath`                  | Base path of the Nebula server integration.         | `/_nebula` |
| `enrollmentCodeLength`      | Number of characters in generated enrollment codes. | `6`        |

_**All configuration options are optional.**_

The enrollment code length must be an integer between 6 and 12 matching the server configuration. Both `basePath` and `enrollmentCodeLength` should also match the server configuration.

### Hardware-backed keys

Hardware-backed keys are required by default. Enrollment fails if the device cannot generate a hardware-backed key.

For development on unsupported devices, emulators, or simulators, this requirement can be disabled:

```typescript
const nebula = new Nebula({
	requireHardwareBackedKeys: false,
})
```

Keeping hardware-backed keys enabled is recommended for production applications.

---

## Authenticated requests

`nebula.fetch()` provides a fetch-compatible API with automatic device authentication.

```typescript
const response = await nebula.fetch('https://example.com/api/users', {
	method: 'POST',
	headers: {
		'Content-Type': 'application/json',
	},
	body: JSON.stringify({
		name: 'John Doe',
	}),
})
```

Authentication tokens are automatically attached.

Existing application authentication can be used alongside Nebula:

```typescript
const response = await nebula.fetch('https://example.com/api/profile', {
	headers: {
		Authorization: `Bearer ${userToken}`,
	},
})
```

Sessions are cached in memory and reused until they expire or require reauthentication. When the application restarts, the SDK automatically authenticates again using the existing device identity.

It is recommended to create a single Nebula instance and reuse it throughout your application.

---

## Device identities

By default, device identities are associated with the server's origin, including its protocol, hostname, and port.

Different server origins have independent device identities.

### Custom identities

You can optionally associate a device identity with a custom identifier instead of a server origin.

```typescript
const identity = 'employee-portal'

const code = await nebula.requestEnrollment('https://example.com', identity)

// After administrator approval
const response = await nebula.fetch(
	'https://example.com/api/private',
	{ ...fetchOptions },
	identity,
)
```

Custom identities are useful when maintaining multiple identities for the same server or when a server's domain changes.

```typescript
const response = await nebula.fetch(
	'https://new-domain.example.com/api/private',
	{
		method: 'GET',
	},
	'employee-portal',
)
```

The existing device identity can be reused without another enrollment, provided the new server recognizes the enrolled device.

Always use the same custom identifier when performing operations associated with that identity.

---

## API reference

### Enrollment

| Method                              | Return type        | Description                                                                    |
| ----------------------------------- | ------------------ | ------------------------------------------------------------------------------ |
| `requestEnrollment(url, identity?)` | `Promise<string>`  | Request device enrollment and return the enrollment code.                      |
| `isEnrolled(identity)`              | `Promise<boolean>` | Check whether local enrollment credentials and the associated key exist.       |
| `forget(identity)`                  | `Promise<void>`    | Remove the local device identity, credentials, and associated cached sessions. |

`isEnrolled()` only checks local enrollment state. It does not verify administrator approval or server-side device status.

`forget()` removes the local identity but does not revoke or delete the device on the server.

### Authentication

| Method                                      | Return type         | Description                                                      |
| ------------------------------------------- | ------------------- | ---------------------------------------------------------------- |
| `fetch(url, fetchOptions?, identity?)`      | `Promise<Response>` | Make an authenticated request with automatic session management. |
| `login(url, fetchOptions?, identity?)`      | `Promise<string>`   | Obtain or reuse a valid session token.                           |
| `forceLogin(url, fetchOptions?, identity?)` | `Promise<string>`   | Authenticate without reusing the cached session.                 |
| `isLoggedIn(url, identity?)`                | `Promise<boolean>`  | Check whether an unexpired cached session exists.                |

`fetchOptions` accepts the standard `RequestInit` type.

The `login()` and `forceLogin()` methods are available for applications that require direct access to session tokens. They are not required when using `nebula.fetch()`.

`isLoggedIn()` checks the local session cache and does not verify server-side session validity.

### Device key utilities

| Method                       | Return type               | Description                                             |
| ---------------------------- | ------------------------- | ------------------------------------------------------- |
| `keyExists(identity)`        | `Promise<boolean>`        | Check whether a device identity key exists locally.     |
| `getPublicKey(identity)`     | `Promise<string \| null>` | Retrieve the Base64-encoded DER public key.             |
| `isHardwareBacked(identity)` | `Promise<boolean>`        | Check whether the identity key is hardware-backed.      |
| `sign(identity, message)`    | `Promise<string>`         | Sign a message and return the Base64-encoded signature. |

Identity arguments accept either a server URL or a custom identity identifier.

Private keys are not exposed to JavaScript.

### Device information

The SDK also exports a utility for retrieving native device information.

```typescript
import { getDeviceInfo } from '@nebula-sdk/react-native'

const info = await getDeviceInfo()
```

### Error handling

Nebula exports its error classes for application-level error handling.

```typescript
import { Nebula, ConfigurationError } from '@nebula-sdk/react-native'

try {
	const nebula = new Nebula({
		enrollmentCodeLength: 4,
	})
} catch (error) {
	if (error instanceof ConfigurationError) {
		console.error(error.message)
	}
}
```

---

## Security

Nebula uses asymmetric cryptography and native platform security mechanisms to establish device identity.

Private keys remain on the device and are used to sign server-issued authentication challenges.

- Use HTTPS in production.
- Require hardware-backed keys whenever possible.
- Protect authentication tokens from disclosure.
- Only reuse custom identities across trusted servers.
- Revoke lost or compromised devices through the administrator dashboard.

Hardware-backed keys reduce the risk of private key extraction but do not independently guarantee device integrity.

Nebula complements existing user authentication and authorization systems rather than replacing them.

---

## Server integration

This package requires a compatible Nebula server integration.

See [`@nebula-sdk/express`](../express) for server configuration, endpoint protection, and administrator dashboard setup.

## License

[MIT](../../LICENSE)

---
