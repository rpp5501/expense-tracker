describe('Receipt Upload Flow', () => {
  beforeEach(() => {
    // Login first
    cy.visit('/')
    cy.get('input[type="email"]').type('test@example.com')
    cy.get('input[type="password"]').type('password123')
    cy.get('button[type="submit"]').click()
    cy.url().should('include', '/dashboard')
  })

  it('should upload receipt image', () => {
    // Find upload component
    cy.get('[data-testid="upload-receipt"]').should('be.visible')
    
    // Mock file upload
    cy.fixture('sample-receipt.jpg').then(fileContent => {
      cy.get('input[type="file"]').selectFile({
        contents: Cypress.Buffer.from(fileContent, 'base64'),
        fileName: 'receipt.jpg',
        mimeType: 'image/jpeg'
      }, { force: true })
    })
    
    // Should show upload progress
    cy.get('[data-testid="upload-progress"]').should('be.visible')
    
    // Should show success message
    cy.get('[data-testid="upload-success"]').should('be.visible')
  })

  it('should display uploaded receipts', () => {
    // Should show receipts list
    cy.get('[data-testid="receipts-list"]').should('be.visible')
    
    // Should have at least one receipt
    cy.get('[data-testid="receipt-item"]').should('have.length.at.least', 1)
  })

  it('should allow editing receipt data', () => {
    // Click on first receipt
    cy.get('[data-testid="receipt-item"]').first().click()
    
    // Should show edit form
    cy.get('[data-testid="edit-receipt"]').should('be.visible')
    
    // Edit merchant name
    cy.get('input[name="merchant"]').clear().type('Updated Merchant')
    
    // Save changes
    cy.get('button').contains('Save').click()
    
    // Should show success message
    cy.get('[data-testid="save-success"]').should('be.visible')
  })
})