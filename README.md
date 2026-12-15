# ☕ Code Cup Coffee — Academic Edition

A coffee shop e-commerce web application built using **HTML, CSS, and Vanilla JavaScript**, with **LocalStorage** for client-side data persistence and **Clerk** for user authentication.

This project is an academic edition of the original Code Cup Coffee full-stack application. It maintains the original user experience and business workflows while simplifying the architecture to meet frontend development requirements.

---

## 📌 Project Overview

Code Cup Coffee is a coffee shop e-commerce application that allows customers to browse coffee products, manage shopping carts, and place orders.

The application provides two separate interfaces:

- **Customer Frontend:** Allows customers to browse products, add items to their shopping cart, and place orders.
- **Admin Frontend:** Allows administrators to manage products, view customer orders, and manage order statuses.

The application is designed to run locally on a computer without requiring a custom backend or database.

## 🎯 Project Objectives

- Develop a functional e-commerce website using HTML, CSS, and JavaScript.
- Implement separate customer and admin interfaces.
- Practice frontend application architecture and JavaScript logic.
- Implement client-side data persistence using LocalStorage.
- Integrate Clerk for user authentication.
- Understand CRUD operations through practical product and order management.
- Apply reusable and maintainable code organization.

---

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Web page structure |
| CSS3 | Styling and responsive design |
| Vanilla JavaScript | Application logic and interactions |
| LocalStorage | Client-side data persistence |
| Clerk | User authentication |
| Git | Version control |
| VS Code | Development environment |

**Architecture:** Frontend-only application.

No custom backend server or database is used in this edition.

---

## 🏗️ Application Architecture

The application consists of two frontend interfaces that share browser storage.

```text
                 Code Cup Coffee
                         |
              Clerk Authentication
                         |
              +----------+----------+
              |                     |
        User Frontend          Admin Frontend
              |                     |
        JavaScript Logic       JavaScript Logic
              |                     |
              +----------+----------+
                         |
                   LocalStorage
                         |
              +----------+----------+
              |                     |
           Products               Orders
              |
             Cart
```

### Data Storage

LocalStorage is used to persist application data inside the browser.

The customer and admin applications must run under the same browser origin to access the same LocalStorage data.

For example:

- `http://localhost:5500/user/`
- `http://localhost:5500/admin/`

The browser's storage event can be used to synchronize interface updates between tabs.

**Important:** LocalStorage is browser-specific. It does not synchronize data across different computers, browsers, or browser profiles.

---

## ✨ Main Features

### 👤 Customer Frontend

- Browse available coffee products.
- Search for products.
- View product details and prices.
- Add products to the shopping cart.
- Update product quantities.
- Remove products from the cart.
- Calculate order totals.
- Complete checkout.
- View order history.
- View order statuses.

### 🔐 Authentication

- User registration.
- User login.
- User logout.
- Google authentication, if configured.
- Clerk-based user identity.

### ⚙️ Admin Frontend

- Admin dashboard.
- View product information.
- Add new products.
- Edit existing products.
- Delete products.
- Manage product availability.
- View customer orders.
- View order details.
- Update order statuses.
- Display dashboard statistics based on stored data.

### 💾 Data Persistence

- Store products in LocalStorage.
- Store shopping cart information in LocalStorage.
- Store customer orders in LocalStorage.
- Preserve application data after refreshing the browser.

---

## 📂 Project Structure

The project structure follows the existing application where possible.

```text
code-cup-coffee-academic/
│
├── user/
│   ├── index.html
│   ├── css/
│   ├── js/
│   └── assets/
│
├── admin/
│   ├── index.html
│   ├── css/
│   ├── js/
│   └── assets/
│
├── README.md
└── .gitignore
```

The actual structure may include additional files and folders depending on the existing frontend implementation.

---

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone YOUR_ACADEMIC_REPOSITORY_URL
```

### 2. Open the Project

```bash
cd code-cup-coffee-academic
```

Open the project in Visual Studio Code:

```bash
code .
```

### 3. Configure Clerk

Create or use an existing Clerk application.

Configure the frontend publishable key in the appropriate JavaScript configuration file.

Never expose your Clerk secret key in frontend code.

### 4. Run the Application

Use the VS Code Live Server extension or another static development server.

Run both interfaces using the same origin.

Example:

```text
User:
http://localhost:5500/user/

Admin:
http://localhost:5500/admin/
```

Make sure both interfaces use the same protocol, hostname, and port.

---

## 🔄 Example Application Workflow

### Admin Workflow

1. Admin logs in.
2. Admin opens the dashboard.
3. Admin adds or updates coffee products.
4. Product information is saved in LocalStorage.
5. Admin views incoming customer orders.
6. Admin updates order statuses.

### Customer Workflow

1. Customer registers or logs in.
2. Customer browses available products.
3. Customer adds products to the cart.
4. Customer proceeds to checkout.
5. Customer places an order.
6. Order information is saved in LocalStorage.
7. Customer views order history.

---

## ⚠️ Project Limitations

This application is designed for academic demonstration and local development.

- No custom backend server.
- No relational or document database.
- No real-time chat functionality.
- No cross-device data synchronization.
- No real payment processing.
- LocalStorage data can be modified through browser developer tools.
- Clerk authentication requires an internet connection.
- Frontend-only administrator authorization is not suitable for production security.

Payment functionality, if included, is simulated for demonstration purposes.

---

## 🔮 Future Improvements

Potential improvements for a future production edition:

- Develop a REST API using Node.js and Express.
- Integrate PostgreSQL for structured business data.
- Integrate MongoDB for chat history.
- Implement real-time communication using Socket.IO.
- Integrate real payment processing.
- Implement secure server-side authorization.
- Deploy the application to a cloud platform.

---

## 📚 Learning Outcomes

Through this project, I aim to gain practical experience in:

- Frontend development.
- JavaScript application architecture.
- Browser storage and data persistence.
- CRUD operations.
- Authentication integration.
- E-commerce business workflows.
- User interface development.
- Software architecture and maintainability.

---

## 👨‍💻 Developer

**Theara Keo**

Computer Science Student | Aspiring Software Engineer, Data Scientist & AI Engineer

Cambodia Academy of Digital Technology (CADT)

---

## 📄 Project Information

**Project:** Code Cup Coffee

**Edition:** Academic Edition

**Development Type:** Frontend-only Web Application

**Purpose:** Academic Learning and Demonstration

**License:** Academic / Educational Use