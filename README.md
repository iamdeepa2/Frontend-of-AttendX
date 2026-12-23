# AttendX — Frontend

React + Vite client for the AttendX attendance system. It talks to the Django API in
`be_attendx` (set `VITE_API_URL`, see `.env.example`).

```bash
npm install
npm run dev      # http://localhost:5173
npm run lint
npm run build
```

## How the system flows

Everyone signs in on the same page and picks their portal. Accounts are created by the
admin (the first admin is created on the server with `python manage.py createadmin`).

1. **Admin sets up the college** — the Dashboard checklist walks through it:
   1. *Classes* — create a classroom, open it, and add its **subjects**, **teachers** and **students**
      (or add people from the *Students* / *Teachers* pages and pick a classroom).
   2. *Teacher Assignment* — choose who teaches each subject in each classroom.
      Subjects without a teacher are flagged: nobody can mark attendance for them.
2. **Teacher marks attendance** — *Mark Attendance*: classroom → subject → date (today or
   earlier) → mark each student → save. Saving the same class, subject and day again
   updates that sheet instead of creating duplicates.
3. **Student checks their record** — dashboard with overall and subject-wise percentages,
   a warning below 75 %, full history with filters, and notices.
4. **Admin follows up** — *Class Attendance* (daily register per classroom),
   *Attendance History*, *Attendance Reports* and the *Report Generator*
   (student-wise, subject-wise and low-attendance lists, all exportable as CSV),
   and *Notices* for Everyone / Students / Teachers.

Every user can change their password from *Profile*. Sessions expire after 30 days or when
the password changes; the app then returns to the sign-in page.
