# Orkide's flows

```tree
Legend: ① must read
Orkide's flows: every process a person would name, grouped by area, each one a tree doc that names the code it runs
├── The API
│   ├── ① A request through it → [[docs/flows/api-request]]
│   ├── Its errors → [[docs/flows/errors]]
│   ├── Its logs → [[docs/flows/logging]]
│   ├── Types derived from the tables → [[docs/flows/types-contract]]
│   ├── Feature flags → [[docs/flows/feature-flags]]
│   ├── ① The cache and its purge → [[docs/flows/http-cache]]
│   ├── Background jobs → [[docs/flows/jobs]]
│   └── Scheduled work → [[docs/flows/scheduled]]
├── People and data
│   ├── ① Sign-in and roles → [[docs/flows/auth]]
│   ├── ① The database → [[docs/flows/database]]
│   └── ① No address is kept → [[docs/flows/visitor-privacy]]
├── Content
│   ├── Publishing a post or a project → [[docs/flows/publishing]]
│   ├── Reading published content → [[docs/flows/reading-content]]
│   ├── A document's body → [[docs/flows/rich-text]]
│   ├── Charts in a post → [[docs/flows/charts]]
│   ├── Categories and tags → [[docs/flows/taxonomy]]
│   ├── ① Media upload and serving → [[docs/flows/media]]
│   ├── The site's own words → [[docs/flows/site-content]]
│   └── Strings and languages → [[docs/flows/i18n]]
├── Visitors
│   ├── A request through the web Worker → [[docs/flows/web-request]]
│   ├── The public pages → [[docs/flows/pages]]
│   ├── Search, feeds and agents → [[docs/flows/seo-discovery]]
│   ├── ① Searching the site → [[docs/flows/search]]
│   ├── Link previews drawn per document → [[docs/flows/link-previews]]
│   ├── ① The contact form → [[docs/flows/contact]]
│   ├── ① Traffic analytics → [[docs/flows/analytics]]
│   └── ① Live visitors → [[docs/flows/live-visitors]]
├── The admin console → [[docs/flows/admin]]
├── The look
│   ├── The Blueprint skin → [[docs/flows/skin]]
│   └── Brand and static media → [[docs/flows/brand-assets]]
└── Building it
    ├── Deriving a product → [[docs/flows/derive]]
    ├── The workspace → [[docs/flows/workspace]]
    ├── Running it locally → [[docs/flows/local-setup]]
    ├── Tests and measurements → [[docs/flows/testing]]
    ├── ① Before a commit and a push → [[docs/flows/commit-checks]]
    └── ① CI and deploy → [[docs/flows/ci-deploy]]
```

These are Orkide's flows. A product derived from Orkide keeps them, and adds its own under a node of its own root tree; a flow it changes is changed here too when every product needs it.
