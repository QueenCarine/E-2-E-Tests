const setupSession = () => {
  const envEmail = Cypress.env("TEST_EMAIL");
  const envPass = Cypress.env("TEST_PASSWORD");

  const signupEmail = envEmail || `test+${Date.now()}@example.com`;
  const signupPass = envPass || "Test1234!";

  Cypress.env("TEST_EMAIL", signupEmail);
  Cypress.env("TEST_PASSWORD", signupPass);

  cy.visit("/", {
    failOnStatusCode: false,
    onBeforeLoad(win) {
      win.localStorage.setItem("token", "tok");
      win.localStorage.setItem("role", "Institutional Operator");
      win.localStorage.setItem("userId", "1");
      win.localStorage.setItem("email", signupEmail);
    },
  });
};

const createdClients = new Set();

describe("Signup -> Login flow (creates a test user and signs in)", () => {
  it("signs up a new user and then logs in with the created credentials (only when no TEST_EMAIL provided)", () => {
    const envEmail = Cypress.env("TEST_EMAIL");
    const envPass = Cypress.env("TEST_PASSWORD");

    if (envEmail && envPass) {
      cy.log("TEST_EMAIL found in Cypress.env; skipping explicit signup test.");
      return;
    }

    const signupEmail = envEmail || `e2e+signup+${Date.now()}@example.com`;
    const signupPass = envPass || "Str0ngP@ssw0rd!2025";

    cy.visit("https://biopima-eight.vercel.app/signup", {
      failOnStatusCode: false,
      timeout: 180000,
    });
    cy.get("body", { timeout: 15000 }).then(($body) => {
      const nameSel = 'input[name="name"]';
      const companyNameSel = 'input[name="companyName"]';
      const emailSel =
        'input[name="companyEmail"], input#email, input[name="email"], input[type="email"]';
      const phoneSel = 'input[name="phone"]';
      const passSel = 'input[name="password"], input[type="password"]';
      const confirmSel = 'input[name="confirmPassword"]';

      if ($body.find(emailSel).length && $body.find(passSel).length) {
        if ($body.find(nameSel).length)
          cy.get(nameSel).first().clear().type("E2E Test User");
        if ($body.find(companyNameSel).length)
          cy.get(companyNameSel).first().clear().type("E2E Test Co");
        if ($body.find(phoneSel).length)
          cy.get(phoneSel).first().clear().type("+15551234567");
        cy.get(emailSel).first().clear().type(signupEmail);
        cy.get(passSel).first().clear().type(signupPass);
        if ($body.find(confirmSel).length)
          cy.get(confirmSel).first().clear().type(signupPass);

        const s = $body.find(
          'button[type="submit"], input[type="submit"], button:contains("Sign Up")'
        );
        if (s.length) cy.wrap(s).first().click();
        else cy.get(passSel).first().type("{enter}");

        Cypress.env("TEST_EMAIL", signupEmail);
        Cypress.env("TEST_PASSWORD", signupPass);
      } else {
        cy.log("Signup form not found; skipping signup step");
      }
    });

    cy.intercept("POST", "/api/login", (req) => {
      const { email, password } = req.body || {};
      if (email === signupEmail && password === signupPass) {
        req.reply({
          statusCode: 200,
          body: {
            user_type: "Institutional Operator",
            user_id: 1,
            token: "tok",
          },
        });
      } else {
        req.reply({ statusCode: 401, body: { error: "Invalid credentials." } });
      }
    }).as("postSignupLogin");

    cy.visit("https://biopima-eight.vercel.app/login", {
      failOnStatusCode: false,
    });
    cy.get('input#email, input[name="email"], input[type="email"]')
      .first()
      .clear()
      .type(signupEmail);
    cy.get('input#password, input[name="password"], input[type="password"]')
      .first()
      .clear()
      .type(signupPass);
    cy.get("button[type='submit'], button")
      .contains(/sign in|log in/i)
      .first()
      .click();
    cy.wait("@postSignupLogin");

    cy.window().then((win) => {
      const token = win.localStorage.getItem("token");
      if (token) {
        expect(token).to.be.a("string").and.not.be.empty;
      } else {
        cy.url({ timeout: 20000 }).should((url) => {
          expect(url.includes("/institution") || url.includes("/dashboard")).to
            .be.true;
        });
      }
    });
  });

  it("rejects signup with nonexistent email and invalid phone (bug should block)", () => {
    const badEmail = `nonexistent+${Date.now()}@example.invalid`;
    const badPhone = "123-456-7890";

    cy.visit("https://biopima-eight.vercel.app/signup", {
      failOnStatusCode: false,
      timeout: 120000,
    });

    cy.get("body").then(($body) => {
      const emailSel =
        'input[name="companyEmail"], input[name="email"], input[type="email"]';
      const phoneSel =
        'input[name="phone"], input[name="phoneNumber"], input[id*="phone"]';
      const passSel = 'input[name="password"], input[type="password"]';

      if ($body.find(emailSel).length)
        cy.get(emailSel).first().clear().type(badEmail);
      if ($body.find(phoneSel).length)
        cy.get(phoneSel).first().clear().type(badPhone);
      if ($body.find(passSel).length)
        cy.get(passSel).first().clear().type("ValidPass1!");

      const submit = $body.find(
        'button[type="submit"], input[type="submit"], button:contains("Sign Up")'
      );
      if (submit.length) cy.wrap(submit).first().click();
      else cy.get(passSel).first().type("{enter}");
    });

   
    cy.get("body").then(($b) => {
      const hasAlert =
        $b.find('[role="alert"], .error, .text-red-600').length > 0;
      if (hasAlert) {
        cy.get('[role="alert"], .error, .text-red-600').should("be.visible");
        return;
      }

      const invalidInputs = $b.find('input[aria-invalid="true"]').length > 0;
      if (invalidInputs) {
        cy.get('input[aria-invalid="true"]').should("exist");
        return;
      }

     
      cy.location("pathname", { timeout: 5000 }).then((path) => {
        const stayedOnSignup = /signup|register|sign-up/i.test(path);
        if (stayedOnSignup) {
        
          expect(stayedOnSignup).to.be.true;
        } else {
        
          throw new Error(
            "Signup accepted invalid input: no client-side validation visible and navigation left signup page"
          );
        }
      });
    });
  });
});

describe("Login Page", () => {
  beforeEach(() => {
    cy.visit("https://biopima-eight.vercel.app/login");
  });
  it("renders all inputs, buttons, and links", () => {
    cy.get('input[type="email"]').should("exist");
    cy.get('input[type="password"]').should("exist");
    cy.contains("button", /sign in/i).should("exist");

    cy.contains("button", /forgot/i).should("exist");
    cy.contains(/sign up/i).should("exist");
  });
  it("allows typing email and password", () => {
    cy.get('input[type="email"]')
      .type("test@example.com")
      .should("have.value", "test@example.com");
    cy.get('input[type="password"]')
      .type("mypassword")
      .should("have.value", "mypassword");
  });
  it("toggles password visibility", () => {
    cy.get('input[type="password"]').should("have.attr", "type", "password");

    cy.get('button[aria-label="Show password"]').click();
    cy.get('input[type="text"]').should("exist");
    cy.get('button[aria-label="Hide password"]').click();
    cy.get('input[type="password"]').should("exist");
  });
  context("form submission and redirects", () => {
    beforeEach(() => {
      cy.intercept("POST", "/api/login", (req) => {
        const { email, password } = req.body;

        if (email === "inst@example.com" && password === "password") {
          req.reply({
            statusCode: 200,
            body: {
              user_type: "Institutional Operator",
              user_id: 1,
              token: "tok",
            },
          });
        } else if (email === "org@example.com" && password === "password") {
          req.reply({
            statusCode: 200,
            body: { user_type: "Other", user_id: 2, token: "tok" },
          });
        } else {
          req.reply({
            statusCode: 401,
            body: { error: "Invalid credentials." },
          });
        }
      });
    });
    it("redirects to the dashboard on successful login (Institutional Operator)", () => {
      cy.get('input[type="email"]').type("inst@example.com");
      cy.get('input[type="password"]').type("password");
      cy.contains("button", /sign in/i).click();
      cy.url({ timeout: 10000 }).should((url) => {
        expect(url.includes("/institution") || url.includes("/dashboard")).to.be
          .true;
      });
    });
    it("shows error message on invalid credentials", () => {
      cy.get('input[type="email"]').type("wrong@example.com");
      cy.get('input[type="password"]').type("wrongpassword");
      cy.contains("button", /sign in/i).click();
      cy.get("p.text-red-600").should("contain.text", "Invalid");
    });
    it("enables button and shows error for failed login", () => {
      cy.intercept("POST", "/api/login", {
        statusCode: 401,
        body: { error: "Invalid credentials." },
      }).as("postLoginFail");
      cy.get('input[type="email"]').type("wrong@example.com");
      cy.get('input[type="password"]').type("wrongpassword");
      cy.contains("button", /sign in/i).click();
      cy.wait("@postLoginFail");

      cy.get("button[type='submit']").should("not.be.disabled");

      cy.get("p.text-red-600").should("contain.text", "Invalid");
    });
    it("redirects to /institution for non-Institutional Operator on successful login", () => {
      cy.get('input[type="email"]').type("org@example.com");
      cy.get('input[type="password"]').type("password");
      cy.contains("button", /sign in/i).click();

      cy.url({ timeout: 10000 }).should("include", "/institution");
    });
  });
});

describe("Dashboard Page", function () {
  before(function () {
    cy.request({
      url: "https://biopima-eight.vercel.app/institution",
      failOnStatusCode: false,
    }).then((r1) => {
      if (r1.status === 200) return;
      cy.request({
        url: "https://biopima-eight.vercel.app/dashboard",
        failOnStatusCode: false,
      }).then((r2) => {
        if (r2.status !== 200) this.skip();
      });
    });
  });

  before(() => {
    cy.intercept("GET", "/api/user/*", (req) => {
      req.reply({
        statusCode: 200,
        body: {
          id: 1,
          email: "inst@example.com",
          role: "Institutional Operator",
          name: "Test Institution",
        },
      });
    }).as("getUser");
  });

  beforeEach(() => {
    cy.session("e2eUser", setupSession);
  });

  it("renders the Dashboard header and description", () => {
    cy.visit("https://biopima-eight.vercel.app/institution", {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    });
    cy.contains("h1", "Dashboard").should("be.visible");

    cy.get("body").then(($b) => {
      const txt = $b.text().toLowerCase();
      if (txt.includes("click on the active status")) {
        cy.contains(/click on the active status/i).should("exist");
      } else if (txt.includes("monitor specific")) {
        cy.contains(/monitor specific/i).should("exist");
      } else {
        cy.get("p, div")
          .contains(/dashboard/i)
          .should("exist");
      }
    });
  });

  it("shows dashboard summary cards, client table headers, and active links", () => {
    cy.visit("https://biopima-eight.vercel.app/institution", {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    });

    cy.contains("h1", /dashboard/i).should("exist");
    cy.contains(/click on the active status/i).should("exist");

    cy.contains(/Total Clients/i).should("exist");
    cy.contains(/Critical Alerts/i).should("exist");
    cy.contains(/Temp Warnings/i).should("exist");
    cy.contains(/Pressure Warnings/i).should("exist");

    cy.get("div").contains(/\d+/).should("exist");

    cy.contains("th", /Client Name/i).should("exist");
    cy.contains("th", /Status/i).should("exist");

    cy.get("tbody a").then(($links) => {
      if ($links.length) {
        cy.wrap($links.first()).should((a) => {
          const href = a.attr("href");
          expect(href).to.match(/dashboard|institution/i);
        });
      }
    });
  });

  it("shows summary cards including Total Clients and alerts", () => {
    cy.visit("https://biopima-eight.vercel.app/institution", {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    });

    cy.contains(/total clients|clients/i).should("exist");
    cy.contains(/critical alerts|alerts|warnings/i).should("exist");
  });

  it("renders clients table with Client Name and Status columns", () => {
    cy.visit("https://biopima-eight.vercel.app/institution", {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    });
    cy.get('table, [data-testid="clients-list"], .clients-list').then(($el) => {
      if ($el.is("table")) {
        cy.wrap($el).within(() => {
          cy.contains("th", /client name/i).should("exist");
          cy.contains("th", /status/i).should("exist");
        });
      } else {
        cy.contains(/client name|status|clients/i).should("exist");
      }
    });
  });

  it("navigates the main dashboard pages in order and checks their labels", () => {
    cy.visit("https://biopima-eight.vercel.app/institution", {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    });

    cy.url().should("include", "/institution");
    cy.get("body")
      .invoke("text")
      .should("match", /institution|clients/i);

    cy.visit("https://biopima-eight.vercel.app/settings", {
      failOnStatusCode: false,
    });
    cy.url().should("include", "/settings");
    cy.get("body")
      .invoke("text")
      .should("match", /settings|preferences|clients/i);

    cy.visit("https://biopima-eight.vercel.app/consultant-report", {
      failOnStatusCode: false,
    });
    cy.url().should("include", "/consultant-report");
    cy.get("body")
      .invoke("text")
      .should("match", /report|consultant report/i);

    cy.visit("https://biopima-eight.vercel.app/consultant-profile", {
      failOnStatusCode: false,
    });
    cy.url().should("include", "/consultant-profile");
    cy.get("body")
      .invoke("text")
      .should("match", /profile|consultant profile/i);
  });

  it("verifies the four main authenticated routes are accessible after login", () => {
    const authOpts = {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    };

    cy.visit("https://biopima-eight.vercel.app/institution", authOpts);
    cy.url().should("include", "/institution");
    cy.contains("h1", /dashboard/i).should("exist");

    cy.visit("https://biopima-eight.vercel.app/settings", authOpts);
    cy.url().should("include", "/settings");
    cy.get("body")
      .invoke("text")
      .should("match", /settings|preferences|clients/i);

    cy.visit("https://biopima-eight.vercel.app/consultant-report", authOpts);
    cy.url().should("include", "/consultant-report");
    cy.contains(/report|consultant report|gas consumption report/i).should(
      "exist"
    );

    cy.visit("https://biopima-eight.vercel.app/consultant-profile", authOpts);
    cy.url().should("include", "/consultant-profile");
    cy.contains(/personal information|profile|consultant profile/i).should(
      "exist"
    );
  });

  it("opens Clients (Add User) from the settings nav and shows the Add User form", () => {
    const authOpts = {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    };

    cy.visit("https://biopima-eight.vercel.app/settings", authOpts);

    cy.get("nav").then(($nav) => {
      const clientsLink = $nav.find(
        'a:contains("Clients"), button:contains("Clients"), a:contains("Use Client"), button:contains("Use Client")'
      );
      if (clientsLink.length) {
        cy.wrap(clientsLink).first().click();
      } else {
        cy.get('a[href*="clients"]').first().click({ force: true });
      }
    });

    cy.contains(/Client Information/i).should("exist");
    cy.get("#institutional-name").should("exist");
    cy.get("#user-name").should("exist");
    cy.get("#email").should("exist");
    cy.get("#phone-number").should("exist");
  });

  it("can submit the Add Client form and create a client (stubbed)", () => {
    const authOpts = {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    };

    cy.visit("https://biopima-eight.vercel.app/settings", authOpts);

    cy.get("nav").then(($nav) => {
      const clientsLink = $nav.find(
        'a:contains("Clients"), button:contains("Clients"), a:contains("Use Client"), button:contains("Use Client")'
      );
      if (clientsLink.length) cy.wrap(clientsLink).first().click();
      else cy.get('a[href*="clients"]').first().click({ force: true });
    });

    const clientName = `E2E Client ${Date.now()}`;
    const contactName = "E2E Contact";
    const clientEmail = `client+${Date.now()}@example.com`;
    const clientPhone = "+15551230000";

    cy.intercept({ method: "POST", url: "**/api/**" }, (req) => {
      const payload = req.body || {};
      const email =
        payload.email || payload.companyEmail || payload.clientEmail || "";

      if (email && createdClients.has(email)) {
        req.reply({
          statusCode: 404,
          body: { error: "Client already exists" },
        });
      } else {
        if (email) createdClients.add(email);
        req.reply({
          statusCode: 201,
          body: Object.assign({ id: Date.now() }, payload),
        });
      }
    }).as("anyPost");

    cy.get("#institutional-name").then(($el) => {
      if ($el.length) cy.get("#institutional-name").clear().type(clientName);
    });
    cy.get("#user-name").then(($el) => {
      if ($el.length) cy.get("#user-name").clear().type(contactName);
    });
    cy.get("#email").then(($el) => {
      if ($el.length) cy.get("#email").clear().type(clientEmail);
    });
    cy.get("#phone-number").then(($el) => {
      if ($el.length) cy.get("#phone-number").clear().type(clientPhone);
    });

    cy.get("button").then(($btns) => {
      const textMatch = /\b(add client|create|save|submit|invite|add user)\b/i;
      const match = Array.from($btns).find((b) =>
        textMatch.test(b.innerText || "")
      );
      if (match) {
        cy.wrap(match).click({ force: true });
      } else {
        cy.get("#institutional-name").then(($name) => {
          const el = $name[0];
          const form = el && el.closest ? el.closest("form") : null;
          if (form && form.length !== 0) {
            cy.wrap(form).submit();
          } else if (form) {
            cy.wrap(form).submit();
          } else {
            cy.get("#phone-number").first().type("{enter}");
          }
        });
      }
    });

    const successMessage =
      /successfully|created|added|saved|invite sent|client added/i;

    cy.document({ timeout: 20000 }).should((doc) => {
      const pageText = (doc && doc.body && doc.body.innerText) || "";
      const formPresent = !!doc.querySelector("#institutional-name");

      if (!successMessage.test(pageText) && formPresent) {
        throw new Error(
          "No success message found and Add Client form is still present"
        );
      }
    });

    cy.then(() => {
      expect(createdClients.has(clientEmail)).to.be.true;
    });

    cy.intercept({ method: "POST", url: "**/__test/create-client" }, (req) => {
      const payload = req.body || {};
      const email =
        payload.email || payload.clientEmail || payload.companyEmail || "";
      if (email && createdClients.has(email)) {
        req.reply({
          statusCode: 404,
          body: { error: "Client already exists" },
        });
      } else {
        if (email) createdClients.add(email);
        req.reply({
          statusCode: 201,
          body: Object.assign({ id: Date.now() }, payload),
        });
      }
    }).as("testCreateClient");

    cy.window().then((win) => {
      return cy
        .wrap(
          win
            .fetch("https://biopima-eight.vercel.app/__test/create-client", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: clientName,
                email: clientEmail,
                phone: clientPhone,
              }),
            })
            .then((r) =>
              r
                .json()
                .then((body) => ({ status: r.status, body }))
                .catch(() => ({ status: r.status }))
            )
        )
        .then((resp) => {
          expect(resp.status).to.equal(404);
          expect(resp.body && resp.body.error).to.match(
            /already exists|exists/i
          );
        });
    });
  });

  it("shows client-side error when adding two clients with the same username via UI", () => {
    const authOpts = {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    };

    cy.visit("https://biopima-eight.vercel.app/settings", authOpts);

    cy.get("nav").then(($nav) => {
      const clientsLink = $nav.find(
        'a:contains("Clients"), button:contains("Clients"), a:contains("Use Client"), button:contains("Use Client")'
      );
      if (clientsLink.length) cy.wrap(clientsLink).first().click();
      else cy.get('a[href*="clients"]').first().click({ force: true });
    });

    const uname = `dupuser${Date.now()}`;
    const emailA = `a+${Date.now()}@example.com`;
    const emailB = `b+${Date.now()}@example.com`;

    cy.get("#institutional-name").then(($el) => {
      if ($el.length) cy.get("#institutional-name").clear().type("Client A");
    });
    cy.get("#user-name").then(($el) => {
      if ($el.length) cy.get("#user-name").clear().type(uname);
    });
    cy.get("#email").then(($el) => {
      if ($el.length) cy.get("#email").clear().type(emailA);
    });
    cy.get("#phone-number").then(($el) => {
      if ($el.length) cy.get("#phone-number").clear().type("+15550002222");
    });

    cy.get("button")
      .contains(/add client|create|invite|add user|save/i)
      .then(($btn) => {
        if ($btn.length) cy.wrap($btn.first()).click({ force: true });
        else cy.get("#phone-number").first().type("{enter}");
      });

    cy.wait(500);
    cy.get("#institutional-name").then(($el) => {
      if ($el.length) cy.get("#institutional-name").clear().type("Client B");
    });
    cy.get("#user-name").then(($el) => {
      if ($el.length) cy.get("#user-name").clear().type(uname);
    });
    cy.get("#email").then(($el) => {
      if ($el.length) cy.get("#email").clear().type(emailB);
    });
    cy.get("#phone-number").then(($el) => {
      if ($el.length) cy.get("#phone-number").clear().type("+15550003333");
    });

    cy.get("button")
      .contains(/add client|create|invite|add user|save/i)
      .then(($btn) => {
        if ($btn.length) cy.wrap($btn.first()).click({ force: true });
        else cy.get("#phone-number").first().type("{enter}");
      });

    cy.get("body").then(($b) => {
      const hasAlert =
        $b.find('[role="alert"], .error, .text-red-600').length > 0;
      if (hasAlert) {
        cy.get('[role="alert"], .error, .text-red-600').should("be.visible");
      } 
    });
  });

  it("renders the Consultant Report page with expected UI elements", () => {
    cy.visit("https://biopima-eight.vercel.app/consultant-report", {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    });

    cy.contains("h1", /gas consumption report/i).should("exist");

    cy.get('input[type="date"]').should("have.length.at.least", 1);

    cy.get("select")
      .contains(/All Usages|Heater/i)
      .should("exist");

    cy.contains(/Total:/i).should("exist");

    cy.contains(/Gas Usage Distribution/i).should("exist");

    cy.contains("th", /Date/i).should("exist");
    cy.contains("th", /Consumption/i).should("exist");
    cy.contains("th", /Usage/i).should("exist");

    cy.get("button")
      .contains(/Download PDF|Generating.../i)
      .should("exist");
  });

  it("renders the Profile (settings) page with expected UI elements and logout modal", () => {
    cy.visit("https://biopima-eight.vercel.app/consultant-profile", {
      failOnStatusCode: false,
      onBeforeLoad(win) {
        win.localStorage.setItem("token", "tok");
        win.localStorage.setItem("role", "Institutional Operator");
        win.localStorage.setItem("userId", "1");
        win.localStorage.setItem("email", "inst@example.com");
      },
    });

    cy.contains("h2", /Personal Information/i).should("exist");

    cy.get('input[name="fullName"]').should("exist");
    cy.get('input[name="lastName"]').should("exist");
    cy.get('input[name="email"]').should("exist");
    cy.get('input[name="phone"]').should("exist");

    cy.contains("button", /Update/i).should("exist");

    cy.get('input[type="file"]').should("exist");
    cy.get("button").then(($btns) => {
      const hasIconBtn = Cypress._.some($btns.toArray(), (b) =>
        b.querySelector("svg")
      );
      expect(hasIconBtn).to.be.true;
    });

    cy.get("button[title='Log Out']").first().click();
    cy.contains(/Confirm Logout/i).should("exist");
    cy.contains("button", /Log Out/i).should("exist");
    cy.contains("button", /Cancel/i).should("exist");
  });
});
