using FinanceFlow.Application.UseCases.Auth.Commands.LoginUser;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Interfaces;
using FinanceFlow.UnitTests.Common;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Auth;

public class LoginUserCommandHandlerTests
{
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Mock<IPasswordService> _passwordService = new();
    private readonly Mock<ITokenService> _tokenService = new();
    private readonly Mock<IRefreshTokenService> _refreshTokenService = new();
    private readonly Mock<ITwoFactorChallengeService> _challengeService = new();
    private readonly Mock<ITwoFactorPolicy> _twoFactorPolicy = new();

    private LoginUserCommandHandler CreateHandler() =>
        new(_userRepository.Object,
            _passwordService.Object,
            _tokenService.Object,
            _refreshTokenService.Object,
            _challengeService.Object,
            _twoFactorPolicy.Object);

    [Fact]
    public async Task Handle_DeveRetornarTokens_QuandoCredenciaisSaoValidas()
    {
        // Arrange
        var user = UserBuilder.Build();
        var command = new LoginUserCommand(user.Email, "Teste@123");

        _userRepository
            .Setup(r => r.GetActiveByEmailAsync(user.Email, default))
            .ReturnsAsync(user);
        _passwordService
            .Setup(p => p.Verify(command.Password, user.PasswordHash))
            .Returns(true);
        _tokenService
            .Setup(t => t.GenerateAccessToken(user))
            .Returns("access_token");
        _tokenService
            .Setup(t => t.GenerateRefreshToken())
            .Returns("refresh_token");

        // Act
        var result = await CreateHandler().Handle(command, default);

        // Assert
        result.Should().NotBeNull();
        result.ChallengeToken.Should().BeNull();
        result.Auth.Should().NotBeNull();
        result.Auth!.AccessToken.Should().Be("access_token");
        result.Auth.RefreshToken.Should().Be("refresh_token");
        result.Auth.TokenType.Should().Be("Bearer");
        result.Auth.ExpiresIn.Should().Be(900);
        result.Auth.User.Email.Should().Be(user.Email);
        _refreshTokenService.Verify(r =>
            r.SaveAsync(user.Id, "refresh_token", default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveLancarUnauthorizedException_QuandoEmailNaoExiste()
    {
        // Arrange
        var command = new LoginUserCommand("inexistente@teste.com", "Teste@123");

        _userRepository
            .Setup(r => r.GetActiveByEmailAsync(It.IsAny<string>(), default))
            .ReturnsAsync((User?)null);
        _userRepository
            .Setup(r => r.GetByEmailAsync(It.IsAny<string>(), default))
            .ReturnsAsync((User?)null);

        // Act
        var act = async () => await CreateHandler().Handle(command, default);

        // Assert
        await act.Should().ThrowAsync<UnauthorizedException>()
            .WithMessage("*Email ou senha incorreto*");
    }

    [Fact]
    public async Task Handle_DeveLancarUnauthorizedException_QuandoPasswordErrada()
    {
        // Arrange
        var user = UserBuilder.Build();
        var command = new LoginUserCommand(user.Email, "senha_errada");

        _userRepository
            .Setup(r => r.GetActiveByEmailAsync(user.Email, default))
            .ReturnsAsync(user);
        _passwordService
            .Setup(p => p.Verify(command.Password, user.PasswordHash))
            .Returns(false);

        // Act
        var act = async () => await CreateHandler().Handle(command, default);

        // Assert
        await act.Should().ThrowAsync<UnauthorizedException>()
            .WithMessage("*Email ou senha incorreto*");
    }

    // Conta excluída
    [Fact]
    public async Task Handle_DeveLancarUnauthorizedException_QuandoContaExcluida()
    {
        // Arrange
        var deletedUser = UserBuilder.Build();
        deletedUser.DeletedAt = DateTime.UtcNow;

        var command = new LoginUserCommand(deletedUser.Email, "Teste@123");

        _userRepository
            .Setup(r => r.GetActiveByEmailAsync(deletedUser.Email, default))
            .ReturnsAsync((User?)null);
        _userRepository
            .Setup(r => r.GetByEmailAsync(deletedUser.Email, default))
            .ReturnsAsync(deletedUser);

        // Act
        var act = async () => await CreateHandler().Handle(command, default);

        // Assert
        await act.Should().ThrowAsync<UnauthorizedException>()
            .WithMessage("*excluída*");

        _refreshTokenService.Verify(
            r => r.SaveAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }
}
