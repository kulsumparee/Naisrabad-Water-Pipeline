-- Committee monthly water fee is PKR 100. Overdue starts on the due date (no grace days).

UPDATE public.billing_policies
SET
  residential_fee = 100,
  commercial_fee = 100,
  late_fee_grace_days = 0
WHERE is_active;
