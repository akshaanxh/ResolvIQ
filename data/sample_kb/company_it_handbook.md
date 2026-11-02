# Enterprise IT Operations & Employee Handbook

## Corporate VPN & Secure Remote Access
All remote employees must connect through the Corporate Secure Access VPN before accessing internal enterprise systems, code repositories, internal wikis, or staging environments.
- **Client**: Install the official Enterprise Secure Connect VPN client from the corporate IT Software Catalog.
- **Authentication**: Sign in using your Single Sign-On (SSO) corporate credentials and approve the Multi-Factor Authentication (MFA) push notification.
- **Gateway Selection**: Choose the geocentrically nearest gateway for lowest latency (e.g., US-East, US-West, EU-Central, APAC).
- **Troubleshooting**: If the connection drops or fails:
  1. Verify public internet access.
  2. Restart the VPN client daemon.
  3. Ensure DNS settings are configured to DHCP automatic.
  4. Never disable corporate EDR (CrowdStrike/Defender) or firewall to force VPN connection.
  5. If connection errors persist (Error 403 or TLS handshake timeout), file a ticket with the IT Service Desk including your public IP address and connection log.

## Identity & Password Reset Policy
- Passwords must be a minimum of 16 characters adhering to NIST guidelines (no forced arbitrary 90-day rotations unless compromised).
- Employees should self-service their password resets via the corporate SSO Self-Service Identity Portal (`https://identity.enterprise.internal`).
- Accounts automatically lock for 30 minutes after 5 consecutive failed authentication attempts to mitigate brute-force attacks.
- If self-service recovery fails, contact the IT Service Desk directly. IT personnel will never ask for your password, private keys, or one-time MFA codes under any circumstances.

## Multi-Factor Authentication (MFA)
- Mandatory hardware token (FIDO2 / YubiKey) or approved enterprise authenticator application (Google Authenticator / Okta Verify) for all corporate accounts, email, VPN, and cloud platforms.
- SMS-based MFA is strictly depreciated and restricted to emergency recovery fallback only upon Security approval.
- In case of a lost or damaged MFA device, contact the IT Service Desk immediately for temporary passkey generation following identity video verification.

## Software Installation & Privileged Access Management (PAM)
- Standard employees operate under least-privilege non-administrator accounts.
- Approved enterprise software can be installed on-demand from the Self-Service App Catalog without requiring elevated privileges.
- Specialized software, developer packages, or command-line utilities not present in the catalog require manager approval and a fast-track automated security scan.
- Temporary administrator elevation is provisioned via Just-In-Time (JIT) access requests logged in the PAM console.

## Endpoint Security, Lost or Stolen Devices
- Report lost, misplaced, or stolen company hardware (laptops, phones, tablets) immediately within 1 hour to `security-incident@enterprise.internal` and the IT Service Desk.
- Provide device serial number / asset tag and the approximate last known location.
- Security operations will immediately issue a cryptographic remote wipe command via MDM (Intune / Jamf).
- Do not attempt personal recovery of stolen assets.
