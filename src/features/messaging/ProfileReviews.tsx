import { useState } from "react";
import type { RatingData } from "@/features/ratings/RatingsPanel";
import styles from "./profileReviews.module.css";

const levels = [5, 4, 3, 2, 1];
const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

function reviewDate(value: string) {
  const days = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 86400000));
  if (days < 1) return "Today";
  const unit = days >= 30 ? "month" : days >= 7 ? "week" : "day";
  const count = Math.floor(days / ({ month: 30, week: 7, day: 1 }[unit]));
  return count + " " + unit + (count === 1 ? "" : "s") + " ago";
}

export function ProfileReviews({ data, name, reviewer, canRate, signedIn, busy, submit }: {
  data: RatingData; name: string; reviewer?: string; canRate: boolean; signedIn: boolean; busy: boolean;
  submit: (review: { stars: number; body: string }) => Promise<void>;
}) {
  const mine = data.myReview[0];
  const [selected, setSelected] = useState(mine?.stars ?? 5);
  const firstName = name.trim().split(/\s+/)[0];
  const total = data.distribution.reduce((sum, row) => sum + row.votes, 0);
  const sum = data.distribution.reduce((acc, row) => acc + row.stars * row.votes, 0);
  const average = total ? sum / total : 0;
  return <section aria-label="Ratings and reviews" className={styles.panel}>
    <div className={styles.summary}>
      <div className={styles.score}>
        <strong>{total ? average.toFixed(1) : "—"}</strong>
        <span className={styles.stars} aria-hidden="true">{stars(Math.round(average))}</span>
        <small>{total ? `Based on ${total} student rating${total === 1 ? "" : "s"}` : "No ratings yet"}</small>
      </div>
      <div>{levels.map(level => {
        const count = data.distribution.find(row => row.stars === level)?.votes ?? 0;
        return <div key={level} className={styles.bar}><span>{level} ★</span>
          <progress aria-label={level + " star ratings"} max={total || 1} value={count}/><span>{count}</span></div>;
      })}</div>
    </div>
    {<form className={styles.form} onSubmit={event => {
      event.preventDefault();
      if (!canRate || busy) return;
      void submit({stars: selected, body: String(new FormData(event.currentTarget).get("body") ?? "")});
    }}>
      <h2>{mine ? "Edit your rating for " : "Leave a rating for "}{firstName}</h2>
      <p>Help other students know how useful {firstName}’s notes or marketplace items were.</p>
      <div className={styles.fields}><fieldset disabled={!canRate || busy}><legend>Your Rating</legend>
        {[1,2,3,4,5].map(n => <label key={n} className={styles.choice}>
          <input type="radio" required name="stars" checked={selected === n} onChange={() => setSelected(n)} aria-label={n + " stars"}/>
          <span aria-hidden="true">{n <= selected ? "★" : "☆"}</span>
        </label>)}
      </fieldset><label>Your Name<input placeholder="e.g., Rohan Mehta" readOnly value={reviewer ?? ""}/></label></div>
      <label>Review<textarea disabled={!canRate || busy} name="body" rows={4} maxLength={1200} defaultValue={mine?.body} placeholder="Share how these notes helped with your exam prep or pickup experience…"/></label>
      {!canRate && <small>{signedIn ? "Other members can leave a review on your profile." : "Sign in to post a review."}</small>}
      <button disabled={!canRate || busy}>{mine ? "Update Review" : "Post Review"}</button>
    </form>}
    {data.reviews.map((review, index) => <article key={index} className={styles.review}>
      <header><div><strong>{review.display_name}</strong><small>{[review.course,review.college_name].filter(Boolean).join(" · ")}</small></div>
        <div><span className={styles.stars} aria-label={review.stars + " out of 5 stars"}>{stars(review.stars)}</span>
        {review.reviewed_at && <small><time dateTime={review.reviewed_at}>{reviewDate(review.reviewed_at)}</time></small>}</div></header>
      {review.body && <p>{review.body}</p>}
    </article>)}
  </section>;
}
