namespace Financial;

entity DailyPnl {
  key account    : String(100);
  key date       : Date; // O DateTime, dependiendo de si necesitas hora
  realized       : Decimal(15, 2);
  unrealized     : Decimal(15, 2);
  createdAt      : Timestamp;
  updatedAt      : Timestamp;
}