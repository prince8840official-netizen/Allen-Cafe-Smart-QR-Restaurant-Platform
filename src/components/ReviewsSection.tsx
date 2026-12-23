import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, Quote, CheckCircle2, Send } from 'lucide-react';
import { CustomerReview, VerifiedTable } from '../types';
import { apiFetch } from '../lib/api';

interface StarPickerProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
}

const StarPicker: React.FC<StarPickerProps> = ({ label, value, onChange }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-xs font-bold text-espresso-700">{label}</span>
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} aria-label={`Rate ${label} ${n} stars`}>
          <Star
            className={`w-4 h-4 transition ${
              n <= value ? 'fill-amber-500 text-amber-500' : 'text-cream-400'
            }`}
          />
        </button>
      ))}
    </div>
  </div>
);

export const ReviewsSection: React.FC<{ verifiedTable: VerifiedTable | null }> = ({ verifiedTable }) => {
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [guestName, setGuestName] = useState('');
  const [overallRating, setOverallRating] = useState(5);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [atmosphereRating, setAtmosphereRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    apiFetch<{ reviews: CustomerReview[] }>('/api/reviews')
      .then((d) => setReviews(d.reviews))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) return;
    setSubmitting(true);
    setFeedbackMsg('');
    try {
      const res = await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          tableCode: verifiedTable?.code,
          sig: verifiedTable?.sig,
          guestName,
          overallRating,
          foodRating,
          serviceRating,
          atmosphereRating,
          comment,
        }),
      });
      setFeedbackMsg(res.message);
      setGuestName('');
      setComment('');
    } catch (err: any) {
      setFeedbackMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="py-16 sm:py-24 bg-cream-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-caramel-600">
            Guest Stories
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-espresso-900 mt-2">
            Loved at Every Table
          </h2>
          <p className="text-sm sm:text-base text-espresso-600 mt-2">
            Real moments shared by guests who scanned, played, and dined at Allen Cafe.
          </p>
        </div>

        {/* Approved Reviews Grid */}
        <div className="grid md:grid-cols-3 gap-5">
          {reviews.map((rev, idx) => (
            <motion.div
              key={rev.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
              className="bg-white rounded-3xl p-6 border border-cream-300 shadow-card flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < rev.overallRating ? 'fill-amber-500 text-amber-500' : 'text-cream-300'
                      }`}
                    />
                  ))}
                </div>
                <Quote className="w-6 h-6 text-caramel-400/50" />
              </div>
              <p className="text-sm text-espresso-700 leading-relaxed flex-1">“{rev.comment}”</p>
              <div className="pt-3 border-t border-cream-200 flex items-center justify-between">
                <div className="font-bold text-sm text-espresso-900">{rev.guestName}</div>
                <div className="text-[11px] font-semibold text-espresso-500">
                  Food {rev.foodRating}★ • Vibe {rev.atmosphereRating}★
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Leave a Review Form */}
        <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-cream-300 shadow-card max-w-2xl mx-auto">
          <h3 className="font-display font-bold text-2xl text-espresso-900 text-center">
            Rate Your Allen Cafe Experience
          </h3>
          <p className="text-xs text-espresso-600 text-center mt-1">
            Reviews appear on the homepage after quick moderation by our team.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="text"
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Your name (e.g., Aarav Patel)"
              className="w-full rounded-2xl border border-cream-300 bg-cream-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-caramel-500/40"
            />

            <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-cream-50 border border-cream-200">
              <StarPicker label="Overall" value={overallRating} onChange={setOverallRating} />
              <StarPicker label="Food Quality" value={foodRating} onChange={setFoodRating} />
              <StarPicker label="Service" value={serviceRating} onChange={setServiceRating} />
              <StarPicker label="Atmosphere" value={atmosphereRating} onChange={setAtmosphereRating} />
            </div>

            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell us about your favorite dish, coffee, or multiplayer game moment..."
              className="w-full rounded-2xl border border-cream-300 bg-cream-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-caramel-500/40"
            />

            {feedbackMsg && (
              <div className="p-3 rounded-2xl bg-forest-100 text-forest-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedbackMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-full bg-espresso-900 hover:bg-caramel-500 text-cream-50 font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
