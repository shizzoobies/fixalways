import { floridaCities } from "./fl-cities.js";
export const cities = floridaCities.map(name => ({
  name, slug: name.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")
}));
export const labels = {
  hvac: "Heating & AC", plumbing: "Plumbing", electrical: "Electrical",
  roofing: "Roofing", "pest-control": "Pest control", handyman: "Handyman"
};
