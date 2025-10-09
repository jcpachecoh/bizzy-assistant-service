export class UpdateContactInputDto {
  constructor(
    public readonly id: string,
    public readonly firstName?: string,
    public readonly lastName?: string,
    public readonly phone?: string
  ) {}

  static create(data: {
    id: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  }): UpdateContactInputDto {
    return new UpdateContactInputDto(
      data.id,
      data.firstName,
      data.lastName,
      data.phone
    );
  }
}

export class UpdateContactOutputDto {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone?: string;
  readonly updatedAt: Date;
  readonly version: number;

  constructor(
    id: string,
    email: string,
    firstName: string,
    lastName: string,
    updatedAt: Date,
    version: number,
    phone?: string
  ) {
    this.id = id;
    this.email = email;
    this.firstName = firstName;
    this.lastName = lastName;
    this.phone = phone;
    this.updatedAt = updatedAt;
    this.version = version;
  }
}