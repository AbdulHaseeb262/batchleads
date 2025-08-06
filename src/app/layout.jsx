import './globals.css'

export const metadata = {
  title: 'BatchLeads Admin',
  description: 'Admin panel for BatchLeads Scraper',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  )
}
