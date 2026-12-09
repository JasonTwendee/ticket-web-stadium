use std::sync::atomic::{AtomicU64, Ordering};

#[derive(Default)]
pub struct Metrics {
    pub requests_total: AtomicU64,
    pub errors_total: AtomicU64,
    pub orders_created_total: AtomicU64,
    pub checkins_accepted_total: AtomicU64,
    pub checkins_rejected_total: AtomicU64,
    pub payments_processed_total: AtomicU64,
}

impl Metrics {
    pub fn inc_orders(&self) {
        self.orders_created_total.fetch_add(1, Ordering::Relaxed);
    }

    pub fn inc_checkin(&self, accepted: bool) {
        if accepted {
            self.checkins_accepted_total.fetch_add(1, Ordering::Relaxed);
        } else {
            self.checkins_rejected_total.fetch_add(1, Ordering::Relaxed);
        }
    }

    pub fn inc_payment(&self) {
        self.payments_processed_total
            .fetch_add(1, Ordering::Relaxed);
    }

    pub fn render(&self) -> String {
        format!(
            "# HELP ticketing_requests_total Total HTTP requests\n\
             # TYPE ticketing_requests_total counter\n\
             ticketing_requests_total {}\n\
             # HELP ticketing_errors_total Total HTTP errors\n\
             # TYPE ticketing_errors_total counter\n\
             ticketing_errors_total {}\n\
             # HELP ticketing_orders_created_total Orders created\n\
             # TYPE ticketing_orders_created_total counter\n\
             ticketing_orders_created_total {}\n\
             # HELP ticketing_checkins_total Check-ins by result\n\
             # TYPE ticketing_checkins_total counter\n\
             ticketing_checkins_accepted_total {}\n\
             ticketing_checkins_rejected_total {}\n\
             # HELP ticketing_payments_processed_total Payments processed\n\
             # TYPE ticketing_payments_processed_total counter\n\
             ticketing_payments_processed_total {}\n",
            self.requests_total.load(Ordering::Relaxed),
            self.errors_total.load(Ordering::Relaxed),
            self.orders_created_total.load(Ordering::Relaxed),
            self.checkins_accepted_total.load(Ordering::Relaxed),
            self.checkins_rejected_total.load(Ordering::Relaxed),
            self.payments_processed_total.load(Ordering::Relaxed),
        )
    }
}
