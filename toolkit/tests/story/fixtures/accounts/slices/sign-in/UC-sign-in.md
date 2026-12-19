# UC-sign-in - Sign in

> **Use-case specification** with its class diagram, data model and sequence diagrams. A mock slice for the checks of the
> data model: two tables, one foreign key, one stub of another slice's table and one query step.

| Field | Value |
|-------|-------|
| **Slice** | sign-in |
| **Scope** | Feature: Accounts > Sign in |
| **Primary actor** | Person |
| **Maturity** | planned |

**Stories**

<!-- stories:start -->
- A1-A-0001 Sign in with a password
<!-- stories:end -->

## Description
A registered person enters an email and a password. `AuthService` finds the account, opens a session for it and
the person sees the account page.

## Preconditions
- The person has an account that the registration slice created.

## Main flow
1. The person enters the email and the password on `SignInForm`.
2. `AuthService` finds the account by email and has `SessionRepository` store a session that refers to it.
3. The person sees the account page.

## Alternative and exception flows
- **Email missing** -> an error naming the field, nothing is stored.
- **No such account** -> the sign-in is refused and no session is stored.

## Postconditions
- After a sign-in, one `sessions` row refers to the account through `sessions.user_account_id`.

## Acceptance criteria

| AC id | Story | Path | Flow | Given / when / then | Steps |
|---|---|---|---|---|---|
| **AC-sign-in-password** | Sign in with a password | main | password | Given a registered person with the right password, when I sign in with my email and password, then I see my account page. | 1.1, 1.2, 2.1, 2.4, 2.5, 3.1, 3.2 |

## Class diagram

```mermaid
classDiagram
  namespace SessionAggregate {
    class Session {
      <<root entity>>
    }
  }
  note for Session "Rule: a session belongs to exactly one account"
  class UserAccount {
    <<root entity>>
  }
  note for UserAccount "(see registration)"
  class SignInForm {
    <<boundary>>
    +submit(email, password)
  }
  class AuthService {
    <<service>>
    +signIn(email, password) Session
  }
  class SessionRepository {
    <<repository>>
    +findAccount(email) UserAccount
    +add(session) Session
  }
  SignInForm ..> AuthService : signIn
  AuthService --> SessionRepository : add
  SessionRepository ..> Session
  SessionRepository ..> UserAccount : findAccount
```

## Data model

```mermaid
erDiagram
    user_accounts ||--o{ sessions : "signs in through"
    user_accounts {
        uuid id PK "(see registration)"
        varchar email UK "(see registration)"
    }
    sessions {
        uuid id PK
        uuid user_account_id FK
        varchar token_hash UK
        timestamptz revoked_at "nullable: still active until the person signs out"
        timestamptz created_at
        timestamptz updated_at
    }
```

| Table.column | References | On delete | Index | Source | Steps |
|---|---|---|---|---|---|
| `sessions.user_account_id` | `user_accounts.id` | CASCADE | `sessions_user_account_id_idx` | D1 | password 2.5 |

## Sequence diagrams

### Sequence: password

```mermaid
%%{init: {'themeVariables': {'signalTextColor':'#1f2328','labelTextColor':'#1f2328','loopTextColor':'#1f2328','signalColor':'#444','labelBoxBkgColor':'#dde3ea','labelBoxBorderColor':'#444'}}}%%
sequenceDiagram
  actor U as Person
  participant FORM as «boundary»<br/>SignInForm
  participant AUTH as «service»<br/>AuthService
  participant REPO as «repository»<br/>SessionRepository

  rect rgb(235, 242, 250)
    Note over U,AUTH: Phase 1 - Validate the request
    U->>FORM: 1.1 enter email and password
    FORM->>AUTH: 1.2 signIn(email, password)
    alt email missing
      AUTH-->>FORM: 1.3 error {field: email}
    end
  end

  rect rgb(235, 242, 250)
    Note over AUTH,REPO: Phase 2 - Find the account and open the session
    AUTH->>REPO: 2.1 findAccount(email)
    alt no such account
      REPO-->>AUTH: 2.2 none
      AUTH-->>FORM: 2.3 error {message: sign-in refused}
    else account found
      REPO-->>AUTH: 2.4 UserAccount
      AUTH->>REPO: 2.5 INSERT INTO sessions (user_account_id, token_hash) VALUES (account, hash)
      REPO-->>AUTH: 2.6 Session
    end
  end

  rect rgb(235, 242, 250)
    Note over AUTH,U: Phase 3 - Show the account
    AUTH-->>FORM: 3.1 {token}
    FORM-->>U: 3.2 account page shown
  end
```

## Design decisions

| D id | Decision | Alternatives | Why | Source | Steps |
|---|---|---|---|---|---|
| D1 | A session is removed with its account | keep the session | a session without an account has no meaning | user-confirmed | password 2.5 |

## Interface contracts

| Flow | Method and path or message | Request | Success response | Steps |
|---|---|---|---|---|
| password | `AuthService.signIn` | `{email, password}` | `{token}` | 1.2, 3.1 |

## Failure responses

| Failure | Trigger | Client response | AC id | Step |
|---|---|---|---|---|
| password email missing | the email is empty | error `{field: email}` | AC-sign-in-password | password 1.3 |

## Non-functional and security rules

| Rule | Source | Steps |
|---|---|---|
| Only a hash of the token is stored, in `sessions.token_hash` | user-confirmed | password 2.5 |

## Open questions

| Item | Blocking |
|---|---|
| How long a session lasts | no |

## Changes to existing specs

None

## Implementation overview
TBC

## Traceability
TBC
