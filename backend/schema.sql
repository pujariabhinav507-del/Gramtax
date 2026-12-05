DROP DATABASE IF EXISTS gramtax;
CREATE DATABASE gramtax;
USE gramtax;

CREATE TABLE users(
  id INT AUTO_INCREMENT PRIMARY KEY,
  login_id VARCHAR(30) NOT NULL,
  role ENUM('citizen','admin') NOT NULL,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(100),
  address VARCHAR(150),
  password_hash VARCHAR(255) NOT NULL,
  UNIQUE(login_id, role)
);

CREATE TABLE tax_rates(
  type VARCHAR(20) PRIMARY KEY,
  rate INT NOT NULL
);

CREATE TABLE properties(
  id VARCHAR(10) PRIMARY KEY,
  owner_id INT NOT NULL,
  address VARCHAR(150) NOT NULL,
  type VARCHAR(20) NOT NULL,
  area INT NOT NULL,
  status ENUM('Due','Paid','Pending') NOT NULL DEFAULT 'Due',
  FOREIGN KEY(owner_id) REFERENCES users(id),
  FOREIGN KEY(type) REFERENCES tax_rates(type)
);

CREATE TABLE payments(
  id INT AUTO_INCREMENT PRIMARY KEY,
  receipt_no VARCHAR(30) UNIQUE NOT NULL,
  property_id VARCHAR(10) NOT NULL,
  user_id INT NOT NULL,
  amount INT NOT NULL,
  method VARCHAR(30) NOT NULL,
  paid_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(property_id) REFERENCES properties(id),
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE notifications(
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  message VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);