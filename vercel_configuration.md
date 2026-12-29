{
  "version": 2,
  "rewrites": [
    { "source": "/", "destination": "/NZ_Tex_Group_LC_Dashboard_2026.html" }
  ],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "SAMEORIGIN" }
      ]
    }
  ]
}
