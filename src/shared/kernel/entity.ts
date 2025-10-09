export abstract class Entity<TProps> {
  protected readonly _id: string;
  protected readonly props: TProps;

  constructor(props: TProps, id: string) {
    this._id = id;
    this.props = props;
  }

  public get id(): string {
    return this._id;
  }

  public equals(other?: Entity<TProps>): boolean {
    if (other == null || other == undefined) {
      return false;
    }

    if (this === other) {
      return true;
    }

    return this._id === other._id;
  }

  public getProps(): TProps {
    return this.props;
  }
}