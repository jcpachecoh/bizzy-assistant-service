// Application DTOs - no external dependencies
export class CreateContactInputDto {
  constructor(
    public readonly email: string,
    public readonly firstName: string,
    public readonly lastName: string,
    public readonly phone?: string
  ) {}

  static create(data: {
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }): CreateContactInputDto {
    return new CreateContactInputDto(
      data.email,
      data.firstName,
      data.lastName,
      data.phone
    );
  }
}

export class CreateContactOutputDto {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone?: string;
  readonly createdAt: Date;

  constructor(
    id: string,
    email: string,
    firstName: string,
    lastName: string,
    createdAt: Date,
    phone?: string
  ) {
    this.id = id;
    this.email = email;
    this.firstName = firstName;
    this.lastName = lastName;
    this.phone = phone;
    this.createdAt = createdAt;
  }
}