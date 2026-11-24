# Security policy

## Reporting a vulnerability

Email warner@wvez.org with the subject line `ParkNark security`. Include what you
observed and the steps to reproduce it. You will get a reply within five business
days, and a fix or a written reason within thirty.

Please do not open a public issue for a security report.

## What is in scope

This private repository holds a Python pipeline that reads Ora's published parking
ticket files and works out the chance of a ticket on a Chicago block, and a Next.js
app that shows the result on a map.

In scope:

- A ticket file that could make the pipeline publish a wrong number or crash in a way
  the checks miss.
- A dependency that could be swapped for something hostile. The pipeline uses the
  Python standard library only; pytest is the one development dependency.
- The app showing data it should not, or loading scripts from places it should not.

## What is not in scope

There is no login and no user data. Officer numbers in the source are made up by Ora.
The map key is public by design and limited to the app's address.
