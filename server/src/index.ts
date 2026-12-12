import app from './app.js';

const port = Number(process.env.PORT ?? 4720);
app.listen(port, () => console.log(`VendorVet API on http://localhost:${port}`));
