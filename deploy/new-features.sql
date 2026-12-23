/* ============================================================================
   Expences - database script for the features added in the last 4 commits
   Target: SQL Server (the API is .NET Core). Safe to re-run (idempotent).

   New in the app                         Database impact
   -------------------------------------  ---------------------------------------------
   1. Online Shopping menu (orders)       ShoppingOrders table (+ lookup lists)
   2. Bank & Cash "Wallet" menu           WalletAccounts, WalletTransactions, view
      - purchases paid by Cash/UPI/        (a debit row is created/updated/removed with
        NetBanking/Cheque deduct balance    each purchase; "Add money" = credit row)
   3. Date + time on all date fields      Date columns become DATETIME2 / text keeps ISO
   4. 12-hour auto log-off                Sessions table (optional, server-side check)
   5. Auto day/time themes, capital       No database change (front-end only)
      letters
   6. "Add new menu" removed              No change (old custom menus still work)

   The app today stores every form in the generic Records table (Key + DataJson):
     shopping orders -> Key = 'shopping:orders'
     wallet ledger   -> Key = 'wallet:ledger'
   Section A adds the typed tables. Section B copies existing Records rows into
   them so you can move over gradually. If you keep using only /api/records,
   run just Section 0 and skip A/B.
   ============================================================================ */

/* ---------- 0. Base tables (from API-DOCUMENT.md) - created only if missing ---------- */
IF OBJECT_ID('dbo.Users') IS NULL
CREATE TABLE dbo.Users (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    Name      NVARCHAR(100) NOT NULL,
    Mobile    VARCHAR(10)   NOT NULL,
    Email     NVARCHAR(200) NOT NULL,
    JoinedAt  DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Users_Mobile UNIQUE (Mobile),
    CONSTRAINT UQ_Users_Email  UNIQUE (Email)
);
GO
IF OBJECT_ID('dbo.OtpCodes') IS NULL
CREATE TABLE dbo.OtpCodes (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    Mobile    VARCHAR(10)   NOT NULL,
    Email     NVARCHAR(200) NULL,
    CodeHash  VARCHAR(200)  NOT NULL,
    Purpose   VARCHAR(10)   NOT NULL CHECK (Purpose IN ('login','register')),
    ExpiresAt DATETIME2     NOT NULL,
    Attempts  INT           NOT NULL DEFAULT 0,
    Used      BIT           NOT NULL DEFAULT 0
);
GO
IF OBJECT_ID('dbo.Records') IS NULL
BEGIN
    CREATE TABLE dbo.Records (
        Id        INT IDENTITY(1,1) PRIMARY KEY,
        UserId    INT           NOT NULL REFERENCES dbo.Users(Id),
        [Key]     NVARCHAR(100) NOT NULL,
        DataJson  NVARCHAR(MAX) NOT NULL,
        CreatedAt DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2     NULL,
        CONSTRAINT CK_Records_Json CHECK (ISJSON(DataJson) = 1)
    );
    CREATE INDEX IX_Records_User_Key ON dbo.Records (UserId, [Key]);
END
GO

/* ---------- A1. Sessions (12-hour automatic log-off, Jwt__SessionHours = 12) ---------- */
IF OBJECT_ID('dbo.Sessions') IS NULL
BEGIN
    CREATE TABLE dbo.Sessions (
        Id         UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,   -- put in the JWT as "jti"
        UserId     INT          NOT NULL REFERENCES dbo.Users(Id),
        StartedAt  DATETIME2    NOT NULL DEFAULT SYSUTCDATETIME(),
        ExpiresAt  DATETIME2    NOT NULL DEFAULT DATEADD(HOUR, 12, SYSUTCDATETIME()),
        RevokedAt  DATETIME2    NULL                                         -- set on logout
    );
    CREATE INDEX IX_Sessions_User ON dbo.Sessions (UserId, ExpiresAt);
END
GO

/* ---------- A2. Online Shopping ---------- */
IF OBJECT_ID('dbo.ShopItemTypes') IS NULL
BEGIN
    CREATE TABLE dbo.ShopItemTypes (Name NVARCHAR(50) NOT NULL PRIMARY KEY, SortOrder INT NOT NULL);
    INSERT dbo.ShopItemTypes (Name, SortOrder) VALUES
      (N'Groceries',1),(N'Food',2),(N'Fashion',3),(N'Electronics',4),(N'Home & Kitchen',5),(N'Medicine',6),
      (N'Beauty & Personal Care',7),(N'Books & Stationery',8),(N'Toys & Kids',9),(N'Other',10);
END
GO
IF OBJECT_ID('dbo.ShopSources') IS NULL
BEGIN
    CREATE TABLE dbo.ShopSources (Name NVARCHAR(50) NOT NULL PRIMARY KEY, SortOrder INT NOT NULL);
    INSERT dbo.ShopSources (Name, SortOrder) VALUES
      (N'Amazon',1),(N'Flipkart',2),(N'Meesho',3),(N'Myntra',4),(N'Ajio',5),(N'Nykaa',6),(N'Swiggy',7),(N'Zomato',8),
      (N'Swiggy Instamart',9),(N'Blinkit',10),(N'Zepto',11),(N'BigBasket',12),(N'JioMart',13),(N'DMart',14),
      (N'Offline Store',15),(N'Local Market',16),(N'Other',17);
END
GO
IF OBJECT_ID('dbo.PaymentModes') IS NULL
BEGIN
    CREATE TABLE dbo.PaymentModes (
        Name        NVARCHAR(30) NOT NULL PRIMARY KEY,
        WalletAccount VARCHAR(4) NULL CHECK (WalletAccount IN ('bank','cash'))  -- NULL = not deducted from a balance
    );
    INSERT dbo.PaymentModes (Name, WalletAccount) VALUES
      (N'Cash','cash'),(N'UPI','bank'),(N'NetBanking','bank'),(N'Cheque','bank'),(N'Credit Card',NULL);
END
GO
IF OBJECT_ID('dbo.ShoppingOrders') IS NULL
BEGIN
    CREATE TABLE dbo.ShoppingOrders (
        Id          INT IDENTITY(1,1) PRIMARY KEY,
        UserId      INT            NOT NULL REFERENCES dbo.Users(Id),
        RecordId    INT            NULL,                       -- original Records.Id (if migrated)
        Category    NVARCHAR(50)   NOT NULL REFERENCES dbo.ShopItemTypes(Name),   -- Item Type
        Item        NVARCHAR(200)  NOT NULL,                   -- Item
        Source      NVARCHAR(50)   NOT NULL REFERENCES dbo.ShopSources(Name),     -- Bought From
        OrderNo     NVARCHAR(100)  NULL,                       -- Order ID / Bill No
        OrderDate   DATETIME2(0)   NOT NULL,                   -- date AND time
        Amount      DECIMAL(12,2)  NOT NULL CHECK (Amount >= 0),
        Status      NVARCHAR(20)   NOT NULL CHECK (Status IN ('Ordered','Shipped','Delivered','Returned','Cancelled')),
        ReturnTill  DATE           NULL,                       -- Return Window Till
        PayMode     NVARCHAR(30)   NULL REFERENCES dbo.PaymentModes(Name),
        DocumentUrl NVARCHAR(500)  NULL,                       -- invoice / screenshot (blob URL)
        CreatedAt   DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt   DATETIME2      NULL
    );
    CREATE INDEX IX_ShoppingOrders_User ON dbo.ShoppingOrders (UserId, OrderDate DESC);
END
GO

/* ---------- A3. Wallet (Account + Cash balance and ledger) ---------- */
IF OBJECT_ID('dbo.WalletAccounts') IS NULL
BEGIN
    CREATE TABLE dbo.WalletAccounts (Id VARCHAR(4) NOT NULL PRIMARY KEY, Name NVARCHAR(20) NOT NULL);
    INSERT dbo.WalletAccounts (Id, Name) VALUES ('bank', N'Account'), ('cash', N'Cash');
END
GO
IF OBJECT_ID('dbo.WalletTransactions') IS NULL
BEGIN
    CREATE TABLE dbo.WalletTransactions (
        Id        INT IDENTITY(1,1) PRIMARY KEY,
        UserId    INT           NOT NULL REFERENCES dbo.Users(Id),
        RecordId  INT           NULL,                          -- original Records.Id (if migrated)
        Kind      VARCHAR(6)    NOT NULL CHECK (Kind IN ('debit','credit')),   -- debit = spent, credit = money added
        AccountId VARCHAR(4)    NOT NULL REFERENCES dbo.WalletAccounts(Id),
        Amount    DECIMAL(12,2) NOT NULL CHECK (Amount > 0),
        Source    NVARCHAR(200) NULL,                          -- where it was spent (shop / provider)
        Note      NVARCHAR(60)  NULL,                          -- e.g. Salary, ATM withdrawal
        RefMenu   NVARCHAR(50)  NULL,                          -- menu of the purchase that caused the debit
        RefId     INT           NULL,                          -- the purchase's Records.Id / ShoppingOrders.Id
        CreatedAt DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_WalletTx_User ON dbo.WalletTransactions (UserId, AccountId, CreatedAt, Id);
    -- one debit line per purchase (the app updates/removes it when the purchase is edited/deleted)
    CREATE UNIQUE INDEX UX_WalletTx_Debit_Ref ON dbo.WalletTransactions (UserId, RefMenu, RefId)
        WHERE Kind = 'debit' AND RefId IS NOT NULL;
END
GO

/* Ledger with "Previous" and "Balance now" per line - the same table the Wallet screen shows */
CREATE OR ALTER VIEW dbo.vWalletLedger AS
SELECT t.Id, t.UserId, t.AccountId, t.Kind, t.Source, t.Note, t.CreatedAt,
       SignedAmount   = CASE t.Kind WHEN 'credit' THEN t.Amount ELSE -t.Amount END,
       BalanceNow     = SUM(CASE t.Kind WHEN 'credit' THEN t.Amount ELSE -t.Amount END)
                        OVER (PARTITION BY t.UserId, t.AccountId ORDER BY t.CreatedAt, t.Id ROWS UNBOUNDED PRECEDING),
       BalancePrevious = SUM(CASE t.Kind WHEN 'credit' THEN t.Amount ELSE -t.Amount END)
                        OVER (PARTITION BY t.UserId, t.AccountId ORDER BY t.CreatedAt, t.Id ROWS UNBOUNDED PRECEDING)
                        - CASE t.Kind WHEN 'credit' THEN t.Amount ELSE -t.Amount END
FROM dbo.WalletTransactions t;
GO

CREATE OR ALTER VIEW dbo.vWalletBalance AS
SELECT UserId, AccountId,
       Balance = SUM(CASE Kind WHEN 'credit' THEN Amount ELSE -Amount END)
FROM dbo.WalletTransactions
GROUP BY UserId, AccountId;
GO

/* Add money (what the "Add money" button does) */
CREATE OR ALTER PROCEDURE dbo.usp_WalletAddMoney
    @UserId INT, @AccountId VARCHAR(4), @Amount DECIMAL(12,2), @Note NVARCHAR(60) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT dbo.WalletTransactions (UserId, Kind, AccountId, Amount, Note)
    VALUES (@UserId, 'credit', @AccountId, @Amount, COALESCE(NULLIF(LTRIM(RTRIM(@Note)), ''), N'Money added'));
END
GO

/* Record / refresh / remove the debit for one purchase. Pass @Amount = 0 or a non-wallet mode to remove it.
   Rule from the app: only 'Paid' (or no status) purchases paid by Cash/UPI/NetBanking/Cheque are deducted. */
CREATE OR ALTER PROCEDURE dbo.usp_WalletSyncExpense
    @UserId INT, @RefMenu NVARCHAR(50), @RefId INT, @Source NVARCHAR(200), @Note NVARCHAR(60) = NULL,
    @PayMode NVARCHAR(30) = NULL, @PayStatus NVARCHAR(10) = NULL, @Amount DECIMAL(12,2)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Account VARCHAR(4) =
        CASE WHEN @PayStatus IS NOT NULL AND @PayStatus <> 'Paid' THEN NULL
             ELSE (SELECT WalletAccount FROM dbo.PaymentModes WHERE Name = @PayMode) END;

    IF @Account IS NULL OR @Amount IS NULL OR @Amount <= 0
    BEGIN
        DELETE dbo.WalletTransactions WHERE UserId = @UserId AND RefMenu = @RefMenu AND RefId = @RefId AND Kind = 'debit';
        RETURN;
    END

    UPDATE dbo.WalletTransactions
       SET AccountId = @Account, Amount = @Amount, Source = @Source, Note = @Note
     WHERE UserId = @UserId AND RefMenu = @RefMenu AND RefId = @RefId AND Kind = 'debit';

    IF @@ROWCOUNT = 0
        INSERT dbo.WalletTransactions (UserId, Kind, AccountId, Amount, Source, Note, RefMenu, RefId)
        VALUES (@UserId, 'debit', @Account, @Amount, @Source, @Note, @RefMenu, @RefId);
END
GO

/* ---------- B. Copy what the app already saved in Records into the typed tables ---------- */
INSERT dbo.ShoppingOrders (UserId, RecordId, Category, Item, Source, OrderNo, OrderDate, Amount, Status, ReturnTill, PayMode, CreatedAt)
SELECT r.UserId, r.Id,
       JSON_VALUE(r.DataJson,'$.category'), JSON_VALUE(r.DataJson,'$.provider'), JSON_VALUE(r.DataJson,'$.source'),
       JSON_VALUE(r.DataJson,'$.number'),
       TRY_CONVERT(DATETIME2(0), JSON_VALUE(r.DataJson,'$.buyDate')),
       TRY_CONVERT(DECIMAL(12,2), JSON_VALUE(r.DataJson,'$.amount')),
       JSON_VALUE(r.DataJson,'$.status'),
       TRY_CONVERT(DATE, JSON_VALUE(r.DataJson,'$.expiry')),
       JSON_VALUE(r.DataJson,'$.mode'), r.CreatedAt
FROM dbo.Records r
WHERE r.[Key] = 'shopping:orders'
  AND NOT EXISTS (SELECT 1 FROM dbo.ShoppingOrders o WHERE o.RecordId = r.Id)
  AND TRY_CONVERT(DATETIME2(0), JSON_VALUE(r.DataJson,'$.buyDate')) IS NOT NULL
  AND TRY_CONVERT(DECIMAL(12,2), JSON_VALUE(r.DataJson,'$.amount')) IS NOT NULL
  AND JSON_VALUE(r.DataJson,'$.category') IN (SELECT Name FROM dbo.ShopItemTypes)
  AND JSON_VALUE(r.DataJson,'$.source')   IN (SELECT Name FROM dbo.ShopSources);
GO

INSERT dbo.WalletTransactions (UserId, RecordId, Kind, AccountId, Amount, Source, Note, RefId, CreatedAt)
SELECT r.UserId, r.Id,
       JSON_VALUE(r.DataJson,'$.kind'), JSON_VALUE(r.DataJson,'$.account'),
       TRY_CONVERT(DECIMAL(12,2), JSON_VALUE(r.DataJson,'$.amount')),
       JSON_VALUE(r.DataJson,'$.source'), LEFT(JSON_VALUE(r.DataJson,'$.note'), 60),
       TRY_CONVERT(INT, JSON_VALUE(r.DataJson,'$.refId')), r.CreatedAt
FROM dbo.Records r
WHERE r.[Key] = 'wallet:ledger'
  AND NOT EXISTS (SELECT 1 FROM dbo.WalletTransactions w WHERE w.RecordId = r.Id)
  AND JSON_VALUE(r.DataJson,'$.kind') IN ('debit','credit')
  AND JSON_VALUE(r.DataJson,'$.account') IN ('bank','cash')
  AND TRY_CONVERT(DECIMAL(12,2), JSON_VALUE(r.DataJson,'$.amount')) > 0;
GO

/* ---------- Quick checks ---------- */
-- SELECT * FROM dbo.vWalletBalance;
-- SELECT TOP 50 * FROM dbo.vWalletLedger WHERE UserId = 1 ORDER BY CreatedAt DESC, Id DESC;
-- SELECT * FROM dbo.ShoppingOrders WHERE UserId = 1 ORDER BY OrderDate DESC;
