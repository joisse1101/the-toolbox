# viewer-startup Specification

## Purpose

Lets the viewer start without help when its usual port is taken, and makes sure the browser opens the copy that was just started.

## Requirements

### Requirement: The server finds a free port by itself
When `PORT` is not set or is empty, the server SHALL listen on port 3000 when it is free, and otherwise on the next free port after it. When none of the 20 ports from 3000 to 3019 is free, it SHALL listen on any free port. It SHALL NOT stop or change the program that holds a port.

#### Scenario: Port 3000 is free
- **WHEN** the server starts without `PORT` and port 3000 is free
- **THEN** it listens on port 3000

#### Scenario: Port 3000 is taken
- **WHEN** the server starts without `PORT`, port 3000 is taken and port 3001 is free
- **THEN** it listens on port 3001, and the program on port 3000 keeps running

#### Scenario: Another copy from the same checkout is running
- **WHEN** the user runs `npm start` while a viewer from the same checkout listens on port 3000
- **THEN** a second copy starts on the next free port, and the first copy keeps running

#### Scenario: The whole range is taken
- **WHEN** the server starts without `PORT` and ports 3000 to 3019 are all taken
- **THEN** it listens on another free port

### Requirement: A port counts as taken when localhost could reach another program
The server SHALL treat a port as taken when another program accepts connections on it at `127.0.0.1` or `::1`, or when the system does not let the server use it.

#### Scenario: Another program listens on all addresses
- **WHEN** another program listens on port 3000 on all network addresses, and the system would still let the server listen on `127.0.0.1:3000`
- **THEN** the server treats port 3000 as taken

#### Scenario: The system reserves the port
- **WHEN** the system refuses the server permission to use a port
- **THEN** the server treats that port as taken

### Requirement: A port the user sets is used exactly
When `PORT` is set, the server SHALL listen on that port only. When the port is taken, or `PORT` is not a whole number from 1 to 65535, the server SHALL NOT listen, SHALL print a message that names the value and the reason, and SHALL exit with code 1.

#### Scenario: The set port is free
- **WHEN** the server starts with `PORT=4100` and port 4100 is free
- **THEN** it listens on port 4100

#### Scenario: The set port is taken
- **WHEN** the server starts with `PORT=4100` and port 4100 is taken
- **THEN** it exits with code 1, and the message says that port 4100 is in use and that leaving `PORT` unset picks a free port

#### Scenario: The value is not a port
- **WHEN** the server starts with `PORT=abc`
- **THEN** it exits with code 1, and the message names `PORT` and the value `abc`

### Requirement: The server reports the port it uses
Once it listens, the server SHALL print its address with the port it uses. When it did not use port 3000 because that port was taken, it SHALL also say so.

#### Scenario: Started on another port
- **WHEN** port 3000 is taken and the server starts on port 3001
- **THEN** the output holds `http://localhost:3001/` and says that port 3000 is in use

#### Scenario: Started on the usual port
- **WHEN** the server starts on port 3000
- **THEN** the output holds `http://localhost:3000/` and no message about a port in use

### Requirement: The browser opens the copy that was started
`npm start` SHALL open the browser only once the server listens, at the address the server uses. When the server does not start, it SHALL NOT open the browser. With `--no-open` it SHALL never open the browser.

#### Scenario: Started on another port
- **WHEN** the user runs `npm start` and the server starts on port 3001
- **THEN** the browser opens `http://localhost:3001/`

#### Scenario: The server does not start
- **WHEN** the user runs `npm start` with `PORT` set to a port that is taken
- **THEN** no browser page opens and the command exits with code 1

### Requirement: Development mode finds free ports too
With `--dev`, `npm start` SHALL start the development server on port 5173, or on the next free port when it is taken. The development page SHALL send its API requests to the server that the same command started, and the browser SHALL open the development page's actual address.

#### Scenario: Both usual ports are taken
- **WHEN** the user runs `npm start -- --dev` while ports 3000 and 5173 are taken
- **THEN** both servers start on other ports, the browser opens the development page, and its API requests reach the server that was just started
