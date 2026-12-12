export const exampleRequest="Enable secure document sharing with external lawyers."; 
export const supplementalRecords=[{"id":"CON-002","type":"constraint","text":"Every external document access must be attributable to a verified identity in the audit trail.","source":"Fictional security policy","revision":1},{"id":"ENG-002","type":"constraint","text":"Current document permissions are designed for internal users; document-scoped external grants have not been validated.","source":"Fictional engineering note","revision":1},{"id":"EVID-002","type":"evidence","text":"Outside counsel needs to comment on individual passages without creating a separate annotated copy.","source":"Synthetic customer discovery","revision":1}];
export const topics=[
  {
    "id": "collaboration",
    "name": "Collaboration",
    "question": "What should external reviewers be able to do?",
    "context": "The stated need is to review and comment on specific passages. Editing, downloading and uploading have not been established as customer needs.",
    "options": [
      "View and comment on documents",
      "View only; validate feedback needs first",
      "Allow editing; investigate version control"
    ],
    "suggestion": "Start with viewing and commenting, then validate whether further capabilities are needed.",
    "unknown": "Do reviewers need offline access or direct editing?",
    "refs": [
      "EVID-001@1",
      "EVID-002@1"
    ],
    "related": [
      [
        "permissions",
        "Reviewer capabilities determine which permissions are needed."
      ],
      [
        "auditing",
        "Commenting adds events that may need to be attributed."
      ]
    ]
  },
  {
    "id": "authentication",
    "name": "Authentication",
    "question": "How should we verify an external reviewer's identity?",
    "context": "Only authorized recipients can access documents. Existing access relies on an internal authenticated session; external identity verification has not been validated.",
    "options": [
      "Prototype email-based recipient verification",
      "Investigate provisioned guest identities",
      "Evaluate federated external identities"
    ],
    "suggestion": "Evaluate email verification as a low-friction option, subject to security and feasibility validation.",
    "unknown": "Can verified external recipients establish a session without an internal account?",
    "refs": [
      "CON-001@1",
      "ENG-001@1",
      "DEC-001@1",
      "JUDG-001@1"
    ],
    "related": [
      [
        "permissions",
        "Access grants must identify the verified recipient."
      ],
      [
        "lifecycle",
        "Session and reauthentication policy depend on identity handling."
      ],
      [
        "auditing",
        "Audit events need a reliable identity to attribute access."
      ]
    ]
  },
  {
    "id": "permissions",
    "name": "Permissions",
    "question": "What should external recipients have access to?",
    "context": "Existing permissions are designed for internal users. The external reviewer needs access to the shared document, not necessarily the surrounding workspace.",
    "options": [
      "Investigate document-scoped external grants",
      "Evaluate extending existing permissions",
      "Assess a broader permission redesign"
    ],
    "suggestion": "Investigate scoped grants before a wider redesign; enforce authorized access regardless of approach.",
    "unknown": "Can current restrictions and revocation be enforced with a scoped grant?",
    "refs": [
      "CON-001@1",
      "ENG-002@1",
      "EVID-001@1"
    ],
    "related": [
      [
        "authentication",
        "A grant needs a verified recipient."
      ],
      [
        "lifecycle",
        "Revocation and expiration must apply to the grant."
      ]
    ]
  },
  {
    "id": "lifecycle",
    "name": "Access lifecycle",
    "question": "When should external access expire?",
    "context": "Authorized access must be maintained over time. The fictional customer has not specified an expiry period or who can revoke access.",
    "options": [
      "Evaluate time-bound access with explicit revocation",
      "Investigate revocation-only access",
      "Defer expiry policy pending customer discovery"
    ],
    "suggestion": "Explore time-bound access and revocation without assuming an appropriate duration.",
    "unknown": "Who manages access and what expiration period meets the workflow?",
    "refs": [
      "CON-001@1",
      "ENG-001@1"
    ],
    "related": [
      [
        "authentication",
        "Session expiry and reauthentication need a compatible identity mechanism."
      ],
      [
        "permissions",
        "Expired or revoked grants must stop authorizing access."
      ]
    ]
  },
  {
    "id": "auditing",
    "name": "Auditing",
    "question": "What external review activity must be recorded?",
    "context": "The fictional security policy requires access events to be attributable to verified identities. The required granularity for comments and other actions is not established.",
    "options": [
      "Assess extending the existing audit trail",
      "Investigate dedicated external-access events",
      "Validate audit requirements before choosing an implementation"
    ],
    "suggestion": "Validate event requirements and identity attribution before selecting an implementation.",
    "unknown": "Which actions must be recorded, and can existing infrastructure support them?",
    "refs": [
      "CON-002@1",
      "CON-001@1"
    ],
    "related": [
      [
        "authentication",
        "Events must be attributable to the verified identity."
      ],
      [
        "collaboration",
        "Supported reviewer actions determine potential event types."
      ]
    ]
  }
];
export function ensureScenarioRecords(store){const existing=new Set(store.read().map(store.ref));const missing=supplementalRecords.filter(r=>!existing.has(store.ref(r)));if(missing.length)store.append(missing);}
export function nextDecisionId(store){const max=Math.max(0,...store.read().filter(r=>/^DEC-\d+$/.test(r.id)).map(r=>Number(r.id.split('-')[1])));return 'DEC-'+String(max+1).padStart(3,'0');}
