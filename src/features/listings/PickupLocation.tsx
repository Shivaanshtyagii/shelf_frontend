"use client";

import { useEffect, useRef, useState } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";

const key = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_PLACES === "true"
  ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY : undefined;
let initialized = false;
type Location = { address: string; placeId?: string | null };

export function PickupMap({ location, placeId }: { location: string; placeId?: string | null }) {
  const [show, setShow] = useState(false);
  const query = new URLSearchParams({ api: "1", query: location });
  if (placeId) query.set("query_place_id", placeId);
  const embed = key && placeId
    ? "https://www.google.com/maps/embed/v1/place?" + new URLSearchParams({ key, q: "place_id:" + placeId })
    : "https://maps.google.com/maps?" + new URLSearchParams({ q: location, z: "16", output: "embed" });
  return <div className="stack pickup-map">
    {show ? <iframe title={"Pickup location · " + location} loading="lazy" src={embed} referrerPolicy="strict-origin-when-cross-origin" /> :
      <button type="button" className="secondary" onClick={() => setShow(true)}>Show map</button>}
    <a className="button secondary" href={"https://www.google.com/maps/search/?" + query} target="_blank" rel="noreferrer">Open in Google Maps</a>
  </div>;
}

export function PickupLocation({ value, onChange, disabled }: { value: Location; onChange: (value: Location) => void; disabled: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState("");
  const [mapAddress, setMapAddress] = useState(value.address);
  useEffect(() => {
    if (!key) return;
    if (!initialized) { setOptions({ key, v: "weekly" }); initialized = true; }
    let active = true;
    let widget: google.maps.places.PlaceAutocompleteElement | undefined;
    importLibrary("places").then(({ PlaceAutocompleteElement }) => {
      if (!active || !host.current) return;
      widget = new PlaceAutocompleteElement();
      widget.placeholder = "Search Google Maps";
      widget.setAttribute("aria-label", "Search Google Maps for a pickup location");
      widget.addEventListener("gmp-select", ({ placePrediction }) => {
        const address = placePrediction.text.toString();
        onChange({ address, placeId: placePrediction.placeId });
        setMapAddress(address);
      });
      widget.addEventListener("gmp-error", () => {
        setError("Google Maps search is unavailable. Enter the pickup address below.");
        setAvailable(false);
        widget?.remove();
      });
      host.current.appendChild(widget);
      setAvailable(true);
    }).catch(() => { if (active) setError("Google Maps search is unavailable. Enter the pickup address below."); });
    return () => { active = false; widget?.remove(); };
  }, [onChange]);
  return <fieldset className="stack location-field" disabled={disabled}><legend>Pickup location</legend>
    <div ref={host} hidden={!available} />
    {error && <p role="status">{error}</p>}
    {available ? <p>{value.address || "Select a pickup place from the suggestions."}</p> :
      <label>Pickup address<input maxLength={240} value={value.address} onChange={event => onChange({ address: event.target.value })}
        placeholder="Campus building, street and city" onBlur={() => setMapAddress(value.address.trim())} /></label>}
    {mapAddress && <PickupMap location={mapAddress} placeId={value.placeId} />}
  </fieldset>;
}
