CREATE DATABASE StudentDB;
GO
USE StudentDB;
GO
CREATE TABLE student_info (
    full_name NVARCHAR(100) NOT NULL,
    gender    NVARCHAR(10)  NOT NULL CHECK (gender IN ('Male','Female')),
    email     NVARCHAR(150) NOT NULL PRIMARY KEY,   -- unique login identifier
    password  NVARCHAR(255) NOT NULL                -- stores a bcrypt hash, never plain text
);
GO
