export type RatingData = {
  myReview: { stars: number; body: string }[];
  distribution: { stars: number; votes: number }[];
  reviews: { reviewed_at?: string; course?: string; college_name?: string; display_name: string; stars: number; body: string }[];
};
export function RatingsPanel({
  data,
  canRate,
  busy,
  subjectLabel = "material",
  submit,
}: {
  data: RatingData;
  subjectLabel?: string;
  canRate: boolean;
  busy: boolean;
  submit: (review: { stars: number; body: string }) => Promise<void>;
}) {
  const total = data.distribution.reduce((sum, row) => sum + row.votes, 0);
  const average = total
    ? (
        data.distribution.reduce((sum, row) => sum + row.votes * row.stars, 0) /
        total
      ).toFixed(1)
    : null;
  return (
    <section aria-label="Ratings and reviews" className="ratings-section">
      <div className="rating-summary">
        <div>
          <strong>
            {average ?? "No ratings yet"} {average && <span>★</span>}
          </strong>{" "}
          {average && <small>({total} ratings)</small>}
          {data.reviews.map((review, index) => (
            <article key={index} className="review">
              <i aria-hidden="true">{review.display_name.slice(0, 1)}</i>
              <div>
                <strong>{review.display_name}</strong>
                <small> · {review.stars} ★</small>
                {review.body && <p>{review.body}</p>}
              </div>
            </article>
          ))}
        </div>
        <div className="rating-bars">
          {[5, 4, 3, 2, 1].map((stars) => (
            <label key={stars}>
              {stars} <span>★</span>
              <progress
                aria-label={stars + " star ratings"}
                max={total || 1}
                value={
                  data.distribution.find((row) => row.stars === stars)?.votes ??
                  0
                }
              />
            </label>
          ))}
        </div>
      </div>
      {canRate && (
        <details>
          <summary>
            {data.myReview.length ? "Edit your rating" : "Rate this " + subjectLabel}
          </summary>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              void submit({
                stars: Number(fields.get("stars")),
                body: String(fields.get("body") || ""),
              });
            }}
          >
            <label>
              Your rating
              <select
                name="stars"
                required
                defaultValue={data.myReview[0]?.stars ?? ""}
              >
                <option value="" disabled>
                  Choose stars
                </option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} stars
                  </option>
                ))}
              </select>
            </label>
            <label>
              Review (optional)
              <textarea
                maxLength={1200}
                name="body"
                defaultValue={data.myReview[0]?.body}
              />
            </label>
            <button disabled={busy}>Save rating</button>
          </form>
        </details>
      )}
    </section>
  );
}
