export class ListContactsInputDto {
  constructor(
    public readonly limit?: number,
    public readonly offset?: number,
    public readonly email?: string
  ) {}

  static create(data: {
    limit?: number;
    offset?: number;
    email?: string;
  } = {}): ListContactsInputDto {
    return new ListContactsInputDto(
      data.limit,
      data.offset,
      data.email
    );
  }
}

export class ContactDto {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly fullName: string;
  readonly phone?: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;

  constructor(
    id: string,
    email: string,
    firstName: string,
    lastName: string,
    fullName: string,
    createdAt: Date,
    updatedAt: Date,
    version: number,
    phone?: string
  ) {
    this.id = id;
    this.email = email;
    this.firstName = firstName;
    this.lastName = lastName;
    this.fullName = fullName;
    this.phone = phone;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.version = version;
  }
}

export class ListContactsOutputDto {
  readonly contacts: ContactDto[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;

  constructor(
    contacts: ContactDto[],
    total: number,
    limit: number,
    offset: number
  ) {
    this.contacts = contacts;
    this.total = total;
    this.limit = limit;
    this.offset = offset;
  }
}