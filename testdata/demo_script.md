# Raahat-Lite Demo Video Script (< 3 Minutes)

## 1. The Story (0:00 – 0:25)
- On a freezing cold-wave night, a child and an elderly person are sleeping outside without blankets.
- Volunteers get messy text messages, don't know who to help first, and missed assignments silently fail.
- Raahat-Lite solves this locally using AWS SAM CLI, Python Lambdas, and DynamoDB Local.

## 2. Scene 1: New Report & Priority List (0:25 – 1:15)
- Submit a messy report: "4 people outside North Sector Bus Stand Gate 3, two small children, no blankets."
- Show it immediately appear at the top of the Priority List with a CRITICAL badge and a clear `reason`.

## 3. Scene 2: Volunteer Accept & Auto-Reassignment (1:15 – 2:15)
- Volunteer A clicks Accept (status changes to ASSIGNED).
- Show what happens when Volunteer A does not respond in time: the timeout triggers automatic reassignment (status changes to REASSIGNED).
- Volunteer B takes it and marks it RESOLVED.

## 4. Scene 3: Where AWS Fits (2:15 – 2:50)
- Show `template.yaml`, Lambda functions executing in the `sam local start-api` terminal, and the live records inside the `Incidents` DynamoDB table.
- Note that in cloud deployment, the timeout uses Amazon EventBridge Scheduler.