# AI AGENT INSTRUCTIONS: CODE CUP COFFEE — ACADEMIC EDITION

## 1. Your Role

Act as a Senior Software Architect, Frontend Engineer, and Software Migration Specialist.

Your responsibility is to transform my existing Code Cup Coffee full-stack application into a frontend-only academic application using:

- HTML
- CSS
- Vanilla JavaScript
- LocalStorage
- Clerk Authentication

You must analyze the existing project before making changes.

Do not immediately rewrite the entire application.

Your goal is to migrate the architecture while preserving the existing user experience, design, UI components, business logic, and application features wherever possible.

---

## 2. Project Background

The original Code Cup Coffee project is a coffee shop e-commerce application.

It contains two separate frontend experiences:

1. Customer / User Frontend
2. Admin Frontend

The original architecture includes backend services, databases, authentication, and other integrations.

However, this new edition is designed for an academic demonstration on my local computer.

I want to maintain the same application design and workflow while simplifying the architecture.

IMPORTANT:

This is a separate cloned project.

Never modify the original full-stack project.

---

## 3. Target Architecture

The final application must use:

| Component | Technology |
|---|---|
| User Interface | HTML |
| Styling | CSS |
| Application Logic | Vanilla JavaScript |
| Authentication | Clerk |
| Data Persistence | LocalStorage |
| Development Server | VS Code Live Server or equivalent |
| Backend | None |
| Database | None |

Do not introduce:

- Node.js backend
- Express.js
- PostgreSQL
- MongoDB
- Prisma
- Socket.IO
- WebSocket
- React
- Next.js
- Other backend frameworks

Do not introduce additional libraries unless they are genuinely necessary and approved.

Clerk is the only external authentication service that should remain.

The application should run locally using a static development server.

---

## 4. Preserve the Existing UI

This is one of the highest-priority requirements.

DO NOT redesign the application.

DO NOT replace the existing UI with a new template.

DO NOT remove existing CSS styling without a valid technical reason.

Preserve:

- Existing colors
- Typography
- Layout
- Navigation
- Product cards
- Product images
- Buttons
- Modals
- Forms
- Responsive layouts
- User dashboard
- Admin dashboard
- Shopping cart interface
- Checkout interface
- Order management interface

The final application should look as close as possible to the original Code Cup Coffee.

Only modify the UI when necessary to support the new architecture.

---

## 5. User Frontend Requirements

Preserve the existing customer frontend.

Required functionality:

### Product Management

- Display available coffee products.
- Display product details.
- Search products.
- Filter products if supported by the existing application.
- Display product prices and images.
- Display product availability.

### Shopping Cart

- Add products to cart.
- Remove products from cart.
- Update product quantities.
- Calculate subtotal and total.
- Persist cart information in LocalStorage.

### Checkout

- Validate customer information.
- Validate the shopping cart.
- Create an order.
- Generate a unique order ID.
- Save the order in LocalStorage.
- Display order confirmation.

### Customer Orders

- Display the customer's order history.
- Display order details.
- Display order status.

Orders must be associated with the authenticated Clerk user ID.

---

## 6. Admin Frontend Requirements

Preserve the existing admin dashboard.

The administrator must be able to:

### Product Management

- View all products.
- Add new products.
- Edit existing products.
- Delete products.
- Update product prices.
- Update product descriptions.
- Update product images.
- Update product availability.

### Order Management

- View all customer orders.
- View customer information.
- View ordered products.
- View quantities and prices.
- View order totals.
- Update order status.

Supported order statuses should follow the existing project's business rules.

If necessary, use:

- Pending
- Confirmed
- Preparing
- Completed
- Cancelled

### Dashboard

Preserve existing dashboard statistics and calculate them from the available LocalStorage data.

Do not use hardcoded statistics.

---

## 7. Authentication Using Clerk

Keep the existing Clerk integration.

Requirements:

- Preserve registration.
- Preserve login.
- Preserve logout.
- Preserve Google authentication if already implemented.
- Retrieve the authenticated user's information.
- Use the Clerk user ID to associate customer orders.
- Preserve the existing admin access workflow where possible.

IMPORTANT SECURITY REQUIREMENT:

Do not assume that hiding admin buttons or checking a LocalStorage role makes a user an administrator.

Use Clerk's trusted authentication and authorization capabilities where supported.

For this frontend-only academic edition, explain that administrative authorization cannot be fully protected against a malicious user without a trusted backend.

Never store Clerk secret keys in frontend code.

---

## 8. LocalStorage Architecture

Create a centralized storage service.

Do not write repeated LocalStorage logic throughout every JavaScript file.

Suggested architecture:

```text
js/
├── core/
│   ├── storage.js
│   ├── constants.js
│   └── helpers.js
│
├── services/
│   ├── productService.js
│   ├── orderService.js
│   ├── cartService.js
│   └── authService.js
│
├── user/
│   ├── products.js
│   ├── cart.js
│   ├── checkout.js
│   └── orders.js
│
└── admin/
    ├── dashboard.js
    ├── products.js
    └── orders.js
```

You may adjust this structure based on the actual existing project.

Use consistent storage keys, for example:

```javascript
const STORAGE_KEYS = {
    PRODUCTS: "ccc_products",
    ORDERS: "ccc_orders",
    CART: "ccc_cart",
    SETTINGS: "ccc_settings"
};
```

Requirements:

- Handle missing LocalStorage data.
- Handle invalid JSON.
- Provide default product data when appropriate.
- Avoid unnecessary duplicated data.
- Use reusable CRUD functions.
- Keep the storage logic centralized.
- Use versioning or a migration strategy if the storage schema changes.

IMPORTANT:

Both user and admin frontends must use the same browser origin.

For example:

http://localhost:5500/user/

http://localhost:5500/admin/

This allows both applications to access the same LocalStorage.

Use the browser storage event to synchronize updates between tabs.

Remember that LocalStorage is not a shared database across different computers or browser profiles.

---

## 9. Replace Backend Dependencies

Inspect the entire project and identify:

- API requests.
- Fetch calls.
- Axios requests.
- Backend endpoints.
- Database queries.
- Socket.IO connections.
- WebSocket connections.
- Backend authentication dependencies.
- Environment variables.
- Server-dependent business logic.

For every backend-dependent feature:

1. Understand its existing purpose.
2. Identify which frontend components depend on it.
3. Design an appropriate JavaScript replacement.
4. Implement the replacement using LocalStorage.
5. Update the frontend integration.
6. Test the feature.

Do not blindly delete API calls.

Make sure their functionality is replaced before removing the original integration.

---

## 10. Features That Must Be Removed or Simulated

### Real-Time Chat

Remove the real-time messaging infrastructure.

Do not use Socket.IO, WebSocket, or MongoDB.

If the existing UI includes a chat interface, preserve it only if it can be presented as a non-functional visual component or a clearly labeled local demonstration.

Do not claim that it supports real-time communication.

### Payment

Do not process real payments.

If the existing project uses ABA PayWay, replace the payment process with a simulated academic checkout.

Clearly indicate that payment is simulated.

### Order Tracking

Preserve order status display, but do not claim that it is synchronized across different devices.

---

## 11. Code Quality Requirements

Follow clean-code principles.

- Use meaningful variable and function names.
- Avoid unnecessary duplicated logic.
- Separate application logic from UI rendering.
- Use reusable functions.
- Handle errors properly.
- Validate user input.
- Avoid unnecessary global variables.
- Keep JavaScript modules organized.
- Use comments to explain important business logic.
- Maintain existing naming conventions where reasonable.

Do not compress everything into one JavaScript file.

Do not use unnecessary abstractions.

---

## 12. Mandatory Migration Workflow

You must follow these phases in order.

### Phase 1: Project Analysis

Do not modify any files yet.

Analyze:

- Current folder structure.
- User frontend.
- Admin frontend.
- Authentication.
- Product management.
- Shopping cart.
- Checkout.
- Order management.
- Backend API dependencies.
- Database dependencies.
- External services.

Produce a migration report.

Explain what can be reused, what must be replaced, and what should be removed.

### Phase 2: Architecture Design

Propose the new folder structure.

Explain:

- Application architecture.
- LocalStorage architecture.
- Authentication integration.
- Product data flow.
- Order data flow.
- User/admin communication through shared browser storage.

Wait for my approval before making significant changes.

### Phase 3: Core Infrastructure

Implement:

- Storage service.
- Storage constants.
- Reusable helpers.
- Product service.
- Cart service.
- Order service.
- Authentication integration.

### Phase 4: User Frontend Migration

Migrate the customer frontend.

Preserve the existing UI.

Test each feature before continuing.

### Phase 5: Admin Frontend Migration

Migrate the admin dashboard.

Preserve the existing UI.

Make sure admin product changes and customer orders use the same LocalStorage keys and data structures.

### Phase 6: Integration and Testing

Test the complete workflow:

1. Open the admin frontend.
2. Authenticate as admin.
3. Add a coffee product.
4. Open the customer frontend in another tab.
5. Confirm the product appears.
6. Authenticate as a customer.
7. Add a product to the cart.
8. Complete the simulated checkout.
9. Return to the admin dashboard.
10. Confirm the order appears.
11. Update the order status.
12. Return to the customer frontend.
13. Confirm the order status is updated.
14. Refresh both pages.
15. Confirm the data persists.

Also test invalid inputs, empty carts, unavailable products, and missing storage data.

### Phase 7: Documentation

Create a README.md containing:

- Project overview.
- Technologies used.
- Folder structure.
- Architecture explanation.
- Local installation instructions.
- How to configure Clerk.
- How to run the application.
- How LocalStorage works.
- Known limitations.
- Testing instructions.

---

## 13. Important Restrictions

1. Never modify the original full-stack project.
2. Never redesign the existing UI unnecessarily.
3. Never remove features without explaining why.
4. Never delete backend dependencies before replacing their functionality.
5. Never introduce a new backend.
6. Never introduce a database.
7. Never claim LocalStorage provides real-time cross-device synchronization.
8. Never expose Clerk secret keys.
9. Never pretend frontend-only admin authentication is production-secure.
10. Never implement the entire migration without inspecting and testing each phase.

---

## 14. How You Should Work With Me

I am a Computer Science student.

I want to understand the architecture and engineering decisions, not just receive generated code.

For each phase:

1. Explain what you are going to change.
2. Explain why the change is necessary.
3. Explain the architectural concepts.
4. Implement the changes.
5. Show the important files.
6. Explain how the code works.
7. Provide commands to test the implementation.
8. Report any remaining limitations.

Do not overwhelm me with the entire migration at once.

Work incrementally and wait for my approval at the end of each major phase.

## FINAL OBJECTIVE

Create a second version of Code Cup Coffee that:

- Preserves the original application's visual design.
- Has separate user and admin frontends.
- Uses HTML, CSS, and Vanilla JavaScript.
- Retains Clerk authentication.
- Uses LocalStorage for products, carts, and orders.
- Supports the complete local demonstration workflow.
- Requires no custom backend or database.
- Runs on my local computer.

The final result should be a clean, understandable academic implementation of my existing Code Cup Coffee application.