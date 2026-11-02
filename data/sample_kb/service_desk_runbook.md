# IT Service Desk Standard Operating Procedures & Runbook

## Incident Severity & SLA Matrix
- **P1 (Critical Outage)**: Total production system failure, critical security breach, or enterprise-wide service disruption impacting >20% of users. Resolution SLA: < 1 hour. Escalation: On-call incident commander, executive briefing.
- **P2 (High Impact)**: Major business function degraded with no viable operational workaround (e.g., branch office offline, customer-facing portal degraded). Resolution SLA: < 4 hours. Escalation: Tier-3 engineering lead.
- **P3 (Medium Impact)**: Individual user blocked on primary duties with limited or inconvenient workaround. Resolution SLA: < 8 business hours. Escalation: Tier-2 Service Desk specialist.
- **P4 (Low / Informational)**: Minor bug, peripheral request, license inquiry, standard onboarding provisioning. Resolution SLA: < 24 business hours.

## Enterprise Collaboration & Email Troubleshooting
- **Isolated User**: If a single user reports email synchronization failures:
  1. Check corporate identity status in Admin Directory (account active, license assigned).
  2. Test webmail access (`https://mail.enterprise.internal`). If webmail works, issue is local MAPI/OAuth profile corruption.
  3. Clear cached credentials in OS credential manager and re-authenticate via SSO.
- **Widespread / Organization-wide**:
  1. Immediately check real-time provider health dashboard (Microsoft 365, Google Workspace, AWS SES).
  2. Verify public internet DNS resolution for MX and autodiscover records.
  3. Post announcement on incident notification channel and link to active status advisory. Do not instruct individual users to clear settings or reinstall apps.

## Hardware & Laptop Diagnostics Runbook
- For reported laptop sluggishness, thermal throttling, or high memory pressure:
  1. Inspect Task Manager / Activity Monitor for runaway worker processes or outdated browser background tabs.
  2. Verify that local NVMe drive has at least 15% free capacity for swap/virtual memory paging.
  3. Ensure endpoint security agent (EDR) signature definition is current. Under no circumstances should antivirus or EDR services be terminated or uninstalled.
  4. Run integrated vendor hardware diagnostics (Dell SupportAssist / Apple Diagnostics). If SSD SMART errors or thermal fan warnings trip, initiate hardware swap protocol.
