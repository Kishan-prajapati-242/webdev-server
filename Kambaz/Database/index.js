// Seed data now lives in MongoDB (see seed.js). This file only keeps the readable id helper.
export const nextId = (prefix) => `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
