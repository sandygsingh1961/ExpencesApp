/* ============================================================================
   Expences - purge script (SQL Server)
   Tables of the API (EF Core): Users, OtpCodes, Records, Items, Menus, Uploads.
   Deleting a User also deletes their Records, Items, Menus and Uploads rows (cascade).

   SAFE BY DEFAULT: @Execute = 0 only SHOWS what would be deleted (a dry run).
   Set @Execute = 1 to really delete. Everything runs in one transaction: any error rolls it all back.
   TAKE A BACKUP FIRST:   BACKUP DATABASE [YourDb] TO DISK = '/var/opt/mssql/data/before-purge.bak';

   Choose ONE @Mode:
     'otp'       expired / used OTP codes older than @KeepDays (safe housekeeping, run it daily)
     'records'   one form's entries of one user, or of everyone  (@UserMobile, @RecordKey)
     'older'     every user's entries older than @KeepDays (@RecordKeyPrefix limits it, e.g. 'home:')
     'user'      ONE user and all their data (@UserMobile)
     'inactive'  users who never logged in for @KeepDays and have no records
     'all'       EVERYTHING: all users and data (needs @ConfirmText = 'DELETE EVERYTHING')
   ============================================================================ */
SET NOCOUNT ON;

DECLARE @Execute       BIT           = 0;              -- 0 = dry run, 1 = delete for real
DECLARE @Mode          VARCHAR(10)   = 'otp';
DECLARE @KeepDays      INT           = 30;
DECLARE @UserMobile    VARCHAR(15)   = NULL;           -- e.g. '9876543210'
DECLARE @RecordKey     NVARCHAR(100) = NULL;           -- e.g. 'wallet:ledger' (NULL = every form)
DECLARE @RecordKeyPrefix NVARCHAR(100) = NULL;         -- e.g. 'home:' (for 'older')
DECLARE @ConfirmText   VARCHAR(30)   = '';             -- 'DELETE EVERYTHING' for mode 'all'

DECLARE @Now DATETIME2 = SYSUTCDATETIME();
DECLARE @Cutoff DATETIME2 = DATEADD(DAY, -@KeepDays, @Now);
DECLARE @UserId INT = (SELECT Id FROM dbo.Users WHERE Mobile = @UserMobile);

IF @Mode IN ('user') AND @UserId IS NULL
    THROW 50001, 'Set @UserMobile to an existing user.', 1;
IF @Mode = 'all' AND @ConfirmText <> 'DELETE EVERYTHING'
    THROW 50002, 'To purge everything set @ConfirmText = ''DELETE EVERYTHING''.', 1;
IF @Mode NOT IN ('otp','records','older','user','inactive','all')
    THROW 50003, 'Unknown @Mode.', 1;

/* ---- what is there now ---- */
SELECT 'before' AS [when],
       (SELECT COUNT(*) FROM dbo.Users)     AS Users,
       (SELECT COUNT(*) FROM dbo.OtpCodes)  AS OtpCodes,
       (SELECT COUNT(*) FROM dbo.Records)   AS Records,
       (SELECT COUNT(*) FROM dbo.Items)     AS Items,
       (SELECT COUNT(*) FROM dbo.Menus)     AS Menus,
       (SELECT COUNT(*) FROM dbo.Uploads)   AS Uploads;

/* ---- rows that this run targets (kept in temp tables so the dry run and the delete agree) ---- */
CREATE TABLE #Users   (Id INT PRIMARY KEY);
CREATE TABLE #Records (Id INT PRIMARY KEY);
CREATE TABLE #Otp     (Id INT PRIMARY KEY);

IF @Mode = 'otp'
    INSERT #Otp SELECT Id FROM dbo.OtpCodes WHERE ExpiresAt < @Cutoff OR (Used = 1 AND CreatedAt < @Cutoff);

IF @Mode = 'records'
    INSERT #Records
    SELECT Id FROM dbo.Records
    WHERE (@UserId IS NULL OR UserId = @UserId) AND (@RecordKey IS NULL OR [Key] = @RecordKey);

IF @Mode = 'older'
    INSERT #Records
    SELECT Id FROM dbo.Records
    WHERE CreatedAt < @Cutoff AND (@RecordKeyPrefix IS NULL OR [Key] LIKE @RecordKeyPrefix + '%');

IF @Mode = 'user'     INSERT #Users VALUES (@UserId);

IF @Mode = 'inactive'
    INSERT #Users
    SELECT u.Id FROM dbo.Users u
    WHERE u.JoinedAt < @Cutoff
      AND NOT EXISTS (SELECT 1 FROM dbo.Records r WHERE r.UserId = u.Id AND r.CreatedAt >= @Cutoff)
      AND NOT EXISTS (SELECT 1 FROM dbo.OtpCodes o WHERE o.Mobile = u.Mobile AND o.CreatedAt >= @Cutoff);

IF @Mode = 'all'      INSERT #Users SELECT Id FROM dbo.Users;

/* ---- what will be deleted ---- */
SELECT @Mode AS Mode, CASE WHEN @Execute = 1 THEN 'DELETING' ELSE 'DRY RUN (nothing deleted)' END AS Action,
       (SELECT COUNT(*) FROM #Users)   AS UsersToDelete,
       (SELECT COUNT(*) FROM dbo.Records WHERE UserId IN (SELECT Id FROM #Users) OR Id IN (SELECT Id FROM #Records)) AS RecordsToDelete,
       (SELECT COUNT(*) FROM dbo.Items   WHERE UserId IN (SELECT Id FROM #Users)) AS ItemsToDelete,
       (SELECT COUNT(*) FROM dbo.Menus   WHERE UserId IN (SELECT Id FROM #Users)) AS MenusToDelete,
       (SELECT COUNT(*) FROM dbo.Uploads WHERE UserId IN (SELECT Id FROM #Users)) AS UploadRowsToDelete,
       (SELECT COUNT(*) FROM #Otp)     AS OtpCodesToDelete;

/* Files in S3 are NOT removed by SQL. These are the keys to delete from the bucket after a real run:
     aws s3 rm s3://<bucket>/<prefix>/<StorageKey>                                                          */
SELECT StorageKey AS S3KeysToRemove FROM dbo.Uploads WHERE UserId IN (SELECT Id FROM #Users);

IF @Execute = 1
BEGIN
    BEGIN TRY
        BEGIN TRAN;
            DELETE FROM dbo.OtpCodes WHERE Id IN (SELECT Id FROM #Otp);
            DELETE FROM dbo.Records  WHERE Id IN (SELECT Id FROM #Records);
            -- a user's wallet, items, menus, uploads and records go with the user (cascade); written out so it is explicit
            DELETE FROM dbo.Records  WHERE UserId IN (SELECT Id FROM #Users);
            DELETE FROM dbo.Uploads  WHERE UserId IN (SELECT Id FROM #Users);
            DELETE FROM dbo.Items    WHERE UserId IN (SELECT Id FROM #Users);
            DELETE FROM dbo.Menus    WHERE UserId IN (SELECT Id FROM #Users);
            DELETE FROM dbo.OtpCodes WHERE Mobile IN (SELECT Mobile FROM dbo.Users WHERE Id IN (SELECT Id FROM #Users));
            DELETE FROM dbo.Users    WHERE Id IN (SELECT Id FROM #Users);
        COMMIT;
        PRINT 'Purge finished.';
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        PRINT 'Purge FAILED and was rolled back: ' + ERROR_MESSAGE();
        THROW;
    END CATCH
END

SELECT 'after' AS [when],
       (SELECT COUNT(*) FROM dbo.Users)     AS Users,
       (SELECT COUNT(*) FROM dbo.OtpCodes)  AS OtpCodes,
       (SELECT COUNT(*) FROM dbo.Records)   AS Records,
       (SELECT COUNT(*) FROM dbo.Items)     AS Items,
       (SELECT COUNT(*) FROM dbo.Menus)     AS Menus,
       (SELECT COUNT(*) FROM dbo.Uploads)   AS Uploads;

DROP TABLE #Users, #Records, #Otp;

/* ---- recipes (copy the DECLARE values above) ----
   Housekeeping, daily:           @Mode='otp',     @KeepDays=1
   Clear one form of one user:    @Mode='records', @UserMobile='9876543210', @RecordKey='wallet:ledger'
   Clear a form for everyone:     @Mode='records', @RecordKey='home:vegetable'
   Entries older than a year:     @Mode='older',   @KeepDays=365
   Delete one account:            @Mode='user',    @UserMobile='9876543210'
   Remove abandoned accounts:     @Mode='inactive',@KeepDays=180
   Empty the database (testing):  @Mode='all',     @ConfirmText='DELETE EVERYTHING'
   Reset identity counters after 'all' (optional):
       DBCC CHECKIDENT ('dbo.Users', RESEED, 0); DBCC CHECKIDENT ('dbo.Records', RESEED, 0);
       DBCC CHECKIDENT ('dbo.Items', RESEED, 0); DBCC CHECKIDENT ('dbo.Menus', RESEED, 0);
       DBCC CHECKIDENT ('dbo.Uploads', RESEED, 0); DBCC CHECKIDENT ('dbo.OtpCodes', RESEED, 0);
*/
