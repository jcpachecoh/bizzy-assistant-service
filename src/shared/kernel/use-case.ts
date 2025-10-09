import { Result } from './result';

export interface UseCase<TRequest, TResponse> {
  execute(request: TRequest): Promise<Result<TResponse>>;
}

export abstract class BaseUseCase<TRequest, TResponse>
  implements UseCase<TRequest, TResponse>
{
  public abstract execute(request: TRequest): Promise<Result<TResponse>>;

  protected async executeImpl(
    request: TRequest,
    implementation: (request: TRequest) => Promise<Result<TResponse>>
  ): Promise<Result<TResponse>> {
    try {
      return await implementation(request);
    } catch (error) {
      console.error('UseCase execution failed:', error);
      return Result.fail(
        error instanceof Error ? error.message : 'Unknown error occurred'
      );
    }
  }
}